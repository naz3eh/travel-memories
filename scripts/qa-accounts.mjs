import { randomBytes } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const projectRef = "lwqqrwnwycnxuulkhqwu";

export function scope(env) {
  const round = env.QA_ROUND;
  const domain = env.QA_EMAIL_DOMAIN;
  if (!round || !/^[a-z0-9]{1,10}$/.test(round) ||
      !domain || !/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/.test(domain)) {
    throw new Error("Set QA_ROUND (1–10 lowercase letters/digits) and QA_EMAIL_DOMAIN (approved QA mail domain).");
  }
  return { round, domain, directory: join("qa-results", "accounts", round),
    credentialsDirectory: join("qa-results", "account-passwords", round) };
}

export function accountLabel({ round, domain }, nonce) {
  if (!/^[0-9a-f]{16}$/.test(nonce)) throw new Error("Invalid QA account nonce.");
  const fullHandle = `qa_${round}_${nonce}`;
  return { handle: fullHandle.slice(0, 24), email: `qa+${round}-${nonce}@${domain}`, displayName: `QA TEST ${fullHandle}` };
}

export function account() {
  const round = scope(process.env);
  const nonce = randomBytes(8).toString("hex");
  const label = accountLabel(round, nonce);
  const password = randomBytes(18).toString("hex");
  mkdirSync(round.credentialsDirectory, { recursive: true, mode: 0o700 });
  writeFileSync(passwordPath(round, label), password, { flag: "wx", mode: 0o600 });
  mkdirSync(round.directory, { recursive: true, mode: 0o700 });
  writeFileSync(join(round.directory, `${nonce}.json`), JSON.stringify(label), { flag: "wx", mode: 0o600 });
  return { ...label, password };
}

export function passwordPath(round, { displayName }) {
  const nonce = displayName.slice(-16);
  if (accountLabel(round, nonce).displayName !== displayName) throw new Error("Invalid QA password label.");
  return join(round.credentialsDirectory, `qa_${round.round}_${nonce}`);
}
