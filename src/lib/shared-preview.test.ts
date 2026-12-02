import { describe, expect, it } from "vitest";
import { isSharedDatabasePreview, preserveSharedPreviewHandle } from "./shared-preview";

describe("shared preview handle compatibility", () => {
  it("limits the hold to preview builds pinned to the existing project", () => {
    expect(isSharedDatabasePreview("preview", "lwqqrwnwycnxuulkhqwu")).toBe(true);
    expect(isSharedDatabasePreview("production", "lwqqrwnwycnxuulkhqwu")).toBe(false);
    expect(isSharedDatabasePreview("preview", "abcdefghijklmnopqrst")).toBe(false);
  });
  it("keeps existing links/provenance while allowing other profile edits", () => {
    const draft = { username: "new.alias", usernameSource: "chosen" as const, displayName: "New name" };
    const existing = { username: "old_handle", usernameSource: "legacy_unknown" as const };
    expect(preserveSharedPreviewHandle(draft, existing, true)).toEqual({ ...draft, ...existing });
    expect(draft.username).toBe("new.alias");
    expect(preserveSharedPreviewHandle(draft, existing, false)).toBe(draft);
  });
  it("leaves initial signup handles editable before any profile is published", () => {
    const draft = { username: "my.alias", usernameSource: "email_alias" as const };
    expect(preserveSharedPreviewHandle(draft, undefined, true)).toBe(draft);
  });
});
