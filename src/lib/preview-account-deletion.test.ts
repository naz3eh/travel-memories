import { describe, expect, it } from "vitest";
import { isPreviewAccountDeletionEnabled } from "./preview-account-deletion";

describe("preview-only account deletion", () => {
  const ref = "abcdefghijklmnopqrst";
  const enabled = { ENABLE_PREVIEW_ACCOUNT_DELETION: "true", VERCEL_ENV: "preview", PREVIEW_SUPABASE_PROJECT_REF: ref, NEXT_PUBLIC_SUPABASE_URL: `https://${ref}.supabase.co` };
  it("requires an explicit matching isolated project", () => {
    expect(isPreviewAccountDeletionEnabled(enabled)).toBe(true);
    expect(isPreviewAccountDeletionEnabled({ ...enabled, ENABLE_PREVIEW_ACCOUNT_DELETION: undefined })).toBe(false);
    expect(isPreviewAccountDeletionEnabled({ ...enabled, PREVIEW_SUPABASE_PROJECT_REF: undefined })).toBe(false);
    expect(isPreviewAccountDeletionEnabled({ ...enabled, NEXT_PUBLIC_SUPABASE_URL: "https://other.supabase.co" })).toBe(false);
  });
  it("never enables production, even with every opt-in set", () => {
    expect(isPreviewAccountDeletionEnabled({ ...enabled, VERCEL_ENV: "production" })).toBe(false);
    expect(isPreviewAccountDeletionEnabled({ ...enabled, PREVIEW_SUPABASE_PROJECT_REF: "lwqqrwnwycnxuulkhqwu", NEXT_PUBLIC_SUPABASE_URL: "https://lwqqrwnwycnxuulkhqwu.supabase.co" })).toBe(false);
  });
});
