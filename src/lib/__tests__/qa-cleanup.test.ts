import { describe, expect, it } from "vitest";
import { accountLabel, scope } from "../../../scripts/qa-accounts.mjs";
import { recordedLabel, validateTargets } from "../../../scripts/qa-cleanup.mjs";

const round = scope({ QA_ROUND: "r2", QA_EMAIL_DOMAIN: "testing.example" });
const nonce = "0123456789abcdef";
const label = accountLabel(round, nonce);
const id = "74154431-fdc7-4e2a-8d83-a36a911571de";
const object = { bucket: "stamps-redacted", name: `${id}/sample.png`, owner: id };
const target = { ...label, id, objects: [object] };

describe("live QA cleanup scope", () => {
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
