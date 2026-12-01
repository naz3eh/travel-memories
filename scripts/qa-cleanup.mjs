import { spawnSync } from "node:child_process";
import { constants } from "node:fs";
import { open, readdir, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { createClient } from "@supabase/supabase-js";
import { accountLabel, passwordPath, projectRef, scope } from "./qa-accounts.mjs";

const url = `https://${projectRef}.supabase.co`;
const buckets = new Set(["stamps-redacted", "memories-photos"]);
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

export function recordedLabel(round, filename, contents) {
  if (!/^[0-9a-f]{16}\.json$/.test(filename)) throw new Error("Unexpected QA manifest filename.");
  const nonce = filename.slice(0, -5);
  const expected = accountLabel(round, nonce);
  const legacyHandle = `qa_${round.round}_${nonce}`;
  if (contents.email !== expected.email || contents.displayName !== expected.displayName ||
      (contents.handle !== expected.handle && contents.handle !== legacyHandle)) {
    throw new Error("QA manifest entry does not match its round, domain, or nonce.");
  }
  return expected;
}

export function validateTargets(rows, labels, { requireProfile = false } = {}) {
  const emails = new Map(labels.map((label) => [label.email, label]));
  const seen = new Set();
  for (const row of rows) {
    const label = emails.get(row.email);
    if (!label || !uuid.test(row.id) || seen.has(row.email) ||
        (requireProfile && row.handle === null) ||
        (row.handle !== null && (row.handle !== label.handle || row.displayName !== label.displayName))) {
      throw new Error("Unexpected auth user or profile; refusing cleanup.");
    }
    if (row.foreignJourneyLegs) throw new Error("Another profile owns legs linked to a QA journey; refusing cleanup.");
    seen.add(row.email);
    for (const object of row.objects) {
      if (!buckets.has(object.bucket) || object.owner !== row.id ||
          !object.name.startsWith(`${row.id}/`) ||
          object.name.split("/").some((part) => !part || part === "." || part === "..")) {
        throw new Error("Unexpected storage bucket, ownership, or path; refusing cleanup.");
      }
    }
  }
}

function query(sql, manifest, readOnly = true) {
  const result = spawnSync("psql", [
    "-XqAtw", "-h", "aws-1-ap-southeast-2.pooler.supabase.com", "-p", "5432",
    "-d", "postgres", "-U", `postgres.${projectRef}`, "-v", "ON_ERROR_STOP=1",
  ], {
    input: `\\set manifest ${Buffer.from(JSON.stringify(manifest)).toString("base64")}\n`
      + `begin ${readOnly ? "read only" : "read write"};\nset local statement_timeout = '30s';\n${sql}\ncommit;\n`,
    encoding: "utf8", maxBuffer: 32 * 1024 * 1024,
    env: { PATH: process.env.PATH, PGPASSWORD: process.env.SUPABASE_DB_PASSWORD,
      PGSSLMODE: "verify-full",
      PGSSLROOTCERT: process.env.SUPABASE_DB_CA_FILE || "/etc/ssl/certs/ca-certificates.crt",
      PGCONNECT_TIMEOUT: "10" },
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(result.stderr.trim() || `psql exited with status ${result.status}`);
  return JSON.parse(result.stdout);
}

const manifestJSON = "convert_from(decode(:'manifest', 'base64'), 'UTF8')::jsonb";
const matching = `
  select u.id, u.email, p.username as handle, p.display_name as "displayName"
  from jsonb_to_recordset(${manifestJSON}) as m(email text)
  join auth.users u on u.email = m.email
  left join public.profiles p on p.id = u.id
`;
const objectScope = "o.owner_id::text = t.id::text or split_part(o.name, '/', 1) = t.id::text";
const foreignJourneyLegs = `
  select from public.journey_legs leg join public.journeys journey on journey.id = leg.journey_id
  where journey.profile_id = t.id and leg.profile_id <> t.id
`;
const inventory = `
  with targets as (${matching})
  select coalesce(jsonb_agg(to_jsonb(t) || jsonb_build_object(
    'objects', (select coalesce(jsonb_agg(jsonb_build_object(
      'bucket', o.bucket_id, 'name', o.name, 'owner', o.owner_id)), '[]'::jsonb)
      from storage.objects o where ${objectScope}),
    'profile', (select count(*) from public.profiles where id = t.id),
    'visited_countries', (select count(*) from public.visited_countries where profile_id = t.id),
    'stamps', (select count(*) from public.stamps where profile_id = t.id),
    'memories', (select count(*) from public.memories where profile_id = t.id),
    'journeys', (select count(*) from public.journeys where profile_id = t.id),
    'journey_legs', (select count(*) from public.journey_legs where profile_id = t.id),
    'foreignJourneyLegs', exists (${foreignJourneyLegs}),
    'land_borders', (select count(*) from public.land_borders where profile_id = t.id),
    'follows', (select count(*) from public.follows where follower_id = t.id or following_id = t.id)
  )), '[]'::jsonb) from targets t;
`;

const deleteUsers = `
  with targets as (
    select u.id from auth.users u
    join jsonb_to_recordset(${manifestJSON}) as m(id uuid, email text, handle text, "displayName" text, "requireProfile" boolean)
      on m.id = u.id and m.email = u.email
    where not exists (
      select from public.profiles p where p.id = u.id and
        (p.username is distinct from m.handle or p.display_name is distinct from m."displayName")
    )
    and (not m."requireProfile" or exists (select from public.profiles p where p.id = u.id))
  ), removed as (
    delete from auth.users u using targets t where u.id = t.id
      and not exists (select from storage.objects o where ${objectScope})
      and not exists (${foreignJourneyLegs})
    returning u.id
  )
  select coalesce(jsonb_agg(id), '[]'::jsonb) from removed;
`;

async function readPassword(path) {
  const file = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW);
  try {
    const stat = await file.stat();
    if (!stat.isFile() || (stat.mode & 0o077) !== 0 || stat.uid !== process.getuid()) {
      throw new Error("QA password file must be private and owned by the current user.");
    }
    const password = await file.readFile("utf8");
    if (!/^[0-9a-f]{36}$/.test(password)) throw new Error("Invalid QA password file.");
    return password;
  } finally {
    await file.close();
  }
}

export async function removeOwnedObjects(client, row, password) {
  const { data, error } = await client.auth.signInWithPassword({ email: row.email, password });
  if (error || !data.session || data.user?.id !== row.id || data.user.email !== row.email) {
    throw new Error("Could not authenticate as the exact QA storage owner; refusing cleanup.");
  }
  for (const bucket of buckets) {
    const names = row.objects.filter((item) => item.bucket === bucket).map(({ name }) => name);
    for (let i = 0; i < names.length; i += 100) {
      const { error: removalError } = await client.storage.from(bucket).remove(names.slice(i, i + 100));
      if (removalError) throw new Error(`Owner Storage API removal failed for ${bucket} (status: ${removalError.statusCode ?? "unknown"}).`);
    }
  }
}

async function cleanup(args) {
  const requireProfile = args.includes("--require-profile");
  const modes = args.filter((arg) => arg !== "--require-profile");
  if (new Set(args).size !== args.length || modes.length > 1 ||
      (modes.length && !["--dry-run", "--apply"].includes(modes[0]))) {
    throw new Error("Usage: npm run qa:cleanup -- [--dry-run|--apply] [--require-profile]");
  }
  const round = scope(process.env);
  const files = await readdir(round.directory).catch((error) => {
    if (error.code === "ENOENT") return [];
    throw error;
  });
  if (!files.length) throw new Error(`No QA account manifest for round "${round.round}" at ${round.directory}. Check QA_ROUND and restore the original manifest; no cleanup was attempted.`);
  const labels = await Promise.all(files.map(async (file) =>
    recordedLabel(round, file, JSON.parse(await readFile(join(round.directory, file), "utf8")))));
  if (!process.env.SUPABASE_DB_PASSWORD) throw new Error("SUPABASE_DB_PASSWORD is required for the live session pooler.");
  if (process.env.QA_SUPABASE_PROJECT_REF !== projectRef) throw new Error("Set QA_SUPABASE_PROJECT_REF to the approved live project.");
  const rows = query(inventory, labels);
  validateTargets(rows, labels, { requireProfile });
  console.log(`QA round ${round.round}: ${labels.length} recorded email(s), ${rows.length} matching auth user(s).`);
  for (const row of rows) console.log(JSON.stringify(row));
  if (modes[0] !== "--apply") return;

  const byEmail = new Map(labels.map((label) => [label.email, label]));
  const owners = rows.filter(({ objects }) => objects.length);
  if (owners.length) {
    const key = process.env.SUPABASE_ANON_KEY;
    if (!key || !process.env.SUPABASE_URL || new URL(process.env.SUPABASE_URL).origin !== url) {
      throw new Error("Provide SUPABASE_ANON_KEY and use the approved Supabase URL for Storage owner sessions.");
    }
    const passwords = await Promise.all(owners.map((row) => readPassword(passwordPath(round, byEmail.get(row.email)))));
    for (const [index, row] of owners.entries()) {
      const client = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
      await removeOwnedObjects(client, row, passwords[index]);
    }
  }
  const removed = rows.length
    ? query(deleteUsers, rows.map(({ id, email }) => ({ id, ...byEmail.get(email), requireProfile })), false)
    : [];
  const remaining = query(inventory, labels);
  if (removed.length !== rows.length || remaining.length) throw new Error("Cleanup incomplete; rerun dry-run and investigate before releasing.");
  await Promise.all(labels.map((label) => rm(passwordPath(round, label), { force: true })));
  console.log(`Removed ${removed.length} QA auth user(s) and their cascading rows; no recorded users remain.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  cleanup(process.argv.slice(2)).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
