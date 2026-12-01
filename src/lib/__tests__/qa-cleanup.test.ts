import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { accountLabel, passwordPath, scope } from "../../../scripts/qa-accounts.mjs";
import { recordedLabel, removeOwnedObjects, validateTargets } from "../../../scripts/qa-cleanup.mjs";

const round = scope({ QA_ROUND: "r2", QA_EMAIL_DOMAIN: "testing.example" });
const nonce = "0123456789abcdef";
const label = accountLabel(round, nonce);
const id = "74154431-fdc7-4e2a-8d83-a36a911571de";
const object = { bucket: "stamps-redacted", name: `${id}/sample.png`, owner: id };
const target = { ...label, id, objects: [object] };

describe("live QA cleanup scope", () => {
  it.each([["--dry-run", false], ["--apply", true]] as const)("fails %s before connecting when the manifest is missing or empty", (mode, empty) => {
    const cwd = mkdtempSync(join(tmpdir(), "tm-qa-cleanup-"));
    try {
      if (empty) mkdirSync(join(cwd, round.directory), { recursive: true });
      const script = fileURLToPath(new URL("../../../scripts/qa-cleanup.mjs", import.meta.url));
      const result = spawnSync(process.execPath, [script, mode], {
        cwd, encoding: "utf8", env: { NODE_ENV: "test", QA_ROUND: round.round, QA_EMAIL_DOMAIN: round.domain },
      });
      expect(result.status).toBe(1);
      expect(result.stderr).toContain('No QA account manifest for round "r2"');
      expect(result.stdout).not.toContain("0 matching");
    } finally {
      rmSync(cwd, { recursive: true, force: true });
    }
  });

  it("accepts only an exact manifest label and uses valid profile handles", () => {
    expect(label.email).toBe("qa+r2-0123456789abcdef@testing.example");
    expect(label.handle).toMatch(/^[a-z0-9_]{2,30}$/);
    expect(recordedLabel(round, `${nonce}.json`, label)).toEqual(label);
    expect(() => recordedLabel(round, `${nonce}.json`, { ...label, email: "someone@testing.example" })).toThrow();
  });

  it("accepts the exact QA profile or a signup that never completed onboarding", () => {
    expect(() => validateTargets([target], [label])).not.toThrow();
    expect(() => validateTargets([{ ...target, handle: null, displayName: null, objects: [] }], [label])).not.toThrow();
  });

  it("records the handle that onboarding accepts without shortening the email, display name or password path", () => {
    const longRound = scope({ QA_ROUND: "longround", QA_EMAIL_DOMAIN: "testing.example" });
    const longLabel = accountLabel(longRound, nonce);
    const fullHandle = "qa_longround_0123456789abcdef";
    expect(longLabel).toEqual({
      email: "qa+longround-0123456789abcdef@testing.example",
      handle: "qa_longround_0123456789a",
      displayName: `QA TEST ${fullHandle}`,
    });
    expect(passwordPath(longRound, longLabel)).toBe(join(longRound.credentialsDirectory, fullHandle));
    expect(recordedLabel(longRound, `${nonce}.json`, longLabel)).toEqual(longLabel);
  });

  it("normalizes only the exact legacy handle and keeps profile validation unchanged", () => {
    const longRound = scope({ QA_ROUND: "longround", QA_EMAIL_DOMAIN: "testing.example" });
    const longLabel = accountLabel(longRound, nonce);
    const filename = `${nonce}.json`;
    const legacy = { ...longLabel, handle: "qa_longround_0123456789abcdef" };
    const normalized = recordedLabel(longRound, filename, legacy);
    expect(normalized).toEqual(longLabel);
    expect(() => validateTargets([{ ...target, ...longLabel }], [normalized])).not.toThrow();
    expect(() => validateTargets([{ ...target, email: longLabel.email, handle: null, displayName: null }], [normalized])).not.toThrow();
    expect(() => validateTargets([{ ...target, ...legacy }], [normalized], { requireProfile: true })).toThrow("Unexpected auth user or profile");
    expect(() => recordedLabel(longRound, filename, { ...legacy, handle: `${longLabel.handle}b` })).toThrow();
    expect(() => recordedLabel(longRound, filename, { ...legacy, email: label.email })).toThrow();
    expect(() => recordedLabel(longRound, filename, { ...legacy, displayName: label.displayName })).toThrow();
  });

  it("requires an exact existing profile in strict recovery mode", () => {
    const strict = { requireProfile: true };
    expect(() => validateTargets([target], [label], strict)).not.toThrow();
    expect(() => validateTargets([{ ...target, handle: null, displayName: null }], [label], strict)).toThrow("Unexpected auth user or profile");
    expect(() => validateTargets([{ ...target, displayName: "QA TEST someone_else" }], [label], strict)).toThrow("Unexpected auth user or profile");
  });

  it("refuses an unrecorded user, another user's profile or another round", () => {
    expect(() => validateTargets([target], [])).toThrow("Unexpected auth user or profile");
    expect(() => validateTargets([{ ...target, handle: "real_user" }], [label])).toThrow("Unexpected auth user or profile");
    expect(() => recordedLabel({ ...round, round: "r3" }, `${nonce}.json`, label)).toThrow();
  });

  it.each([
    { ...object, owner: "other" },
    { ...object, name: "other/sample.png" },
    { ...object, name: `${id}/../sample.png` },
    { ...object, bucket: "unknown" },
  ])("refuses an unexpected storage target", (unexpected) => {
    expect(() => validateTargets([{ ...target, objects: [unexpected] }], [label])).toThrow("Unexpected storage");
  });

  it("refuses a QA journey that would change another profile's leg", () => {
    expect(() => validateTargets([{ ...target, foreignJourneyLegs: true }], [label])).toThrow("Another profile");
  });
});

describe("QA owner storage cleanup", () => {
  function storageClient(accountId: string) {
    const remove = vi.fn().mockResolvedValue({ error: null });
    const from = vi.fn().mockReturnValue({ remove });
    const signInWithPassword = vi.fn().mockResolvedValue({
      error: null, data: { session: {}, user: { id: accountId, email: label.email } },
    });
    return { auth: { signInWithPassword }, storage: { from }, remove };
  }

  it("signs in as the inventoried account and removes only its inventoried objects", async () => {
    const client = storageClient(id);
    await removeOwnedObjects(client, target, "qa-test-password");
    expect(client.auth.signInWithPassword).toHaveBeenCalledWith({ email: label.email, password: "qa-test-password" });
    expect(client.storage.from).toHaveBeenCalledExactlyOnceWith("stamps-redacted");
    expect(client.remove).toHaveBeenCalledExactlyOnceWith([object.name]);
  });

  it("cannot remove anything when the authenticated account ID differs", async () => {
    const client = storageClient("other-account");
    await expect(removeOwnedObjects(client, target, "qa-test-password")).rejects.toThrow("exact QA storage owner");
    expect(client.storage.from).not.toHaveBeenCalled();
  });
});
