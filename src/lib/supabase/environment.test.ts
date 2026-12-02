import { describe, expect, it } from "vitest";
import {
  PREVIEW_SUPABASE_BRANCH,
  PRODUCTION_SUPABASE_PROJECT_REF,
  resolveSupabaseConfiguration,
  type SupabaseEnvironment,
} from "./environment";

const jwt = (claims: Record<string, string>) =>
  `header.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.signature`;
const TEST_PROJECT_REF = "isolatedref";

const previewEnvironment = (overrides: Partial<SupabaseEnvironment> = {}): SupabaseEnvironment => ({
  url: `https://${TEST_PROJECT_REF}.supabase.co`,
  anonKey: jwt({ ref: TEST_PROJECT_REF, role: "anon" }),
  vercelEnvironment: "preview",
  vercelGitCommitRef: PREVIEW_SUPABASE_BRANCH,
  nodeEnvironment: "production",
  previewProjectRef: TEST_PROJECT_REF,
  ...overrides,
});

describe("preview Supabase configuration", () => {
  it("accepts the explicitly pinned project and Vercel branch", () => {
    const environment = previewEnvironment();
    expect(resolveSupabaseConfiguration(environment)).toEqual({
      url: environment.url,
      anonKey: environment.anonKey,
    });
  });

  it("rejects preview builds without an explicit project identity", () => {
    expect(() => resolveSupabaseConfiguration(previewEnvironment({ previewProjectRef: "" })))
      .toThrow("PREVIEW_SUPABASE_PROJECT_REF");
  });

  it("rejects preview builds without Supabase credentials", () => {
    expect(() => resolveSupabaseConfiguration(previewEnvironment({ url: "", anonKey: "" })))
      .toThrow("require a Supabase URL and anon key");
  });

  it("rejects preview builds from any other branch", () => {
    expect(() => resolveSupabaseConfiguration(previewEnvironment({
      vercelGitCommitRef: "devin/another-branch",
    }))).toThrow(PREVIEW_SUPABASE_BRANCH);
  });

  it("rejects preview builds without Vercel's branch identity", () => {
    expect(() => resolveSupabaseConfiguration(previewEnvironment({ vercelGitCommitRef: "" })))
      .toThrow(PREVIEW_SUPABASE_BRANCH);
  });

  it("rejects the live project even when its URL and key match", () => {
    expect(() => resolveSupabaseConfiguration(previewEnvironment({
      previewProjectRef: PRODUCTION_SUPABASE_PROJECT_REF,
      url: `https://${PRODUCTION_SUPABASE_PROJECT_REF}.supabase.co`,
      anonKey: jwt({ ref: PRODUCTION_SUPABASE_PROJECT_REF, role: "anon" }),
    }))).toThrow("separate test Supabase project");
  });

  it("rejects a URL that does not match the test project ref", () => {
    expect(() => resolveSupabaseConfiguration(previewEnvironment({
      url: "https://anotherref.supabase.co",
    }))).toThrow("must match PREVIEW_SUPABASE_PROJECT_REF");
  });

  it("rejects a JWT anon key issued for a different project", () => {
    expect(() => resolveSupabaseConfiguration(previewEnvironment({
      anonKey: jwt({ ref: PRODUCTION_SUPABASE_PROJECT_REF, role: "anon" }),
    }))).toThrow("public key for the configured project");
  });

  it("rejects a JWT service-role key in the public anon-key setting", () => {
    expect(() => resolveSupabaseConfiguration(previewEnvironment({
      anonKey: jwt({ ref: TEST_PROJECT_REF, role: "service_role" }),
    }))).toThrow("public key for the configured project");
  });

  it("accepts a publishable key when the URL matches the explicit project ref", () => {
    expect(resolveSupabaseConfiguration(previewEnvironment({
      anonKey: "sb_publishable_preview_key",
    }))).toMatchObject({ url: `https://${TEST_PROJECT_REF}.supabase.co` });
  });

  it("keeps local demo mode available without Supabase variables", () => {
    expect(resolveSupabaseConfiguration({ nodeEnvironment: "development" })).toBeNull();
  });

  it("keeps local demo mode when only part of the Supabase config is present", () => {
    expect(resolveSupabaseConfiguration({
      url: "https://previewref.supabase.co",
      nodeEnvironment: "development",
    })).toBeNull();
  });

  it("requires an explicit project identity for configured local development", () => {
    expect(() => resolveSupabaseConfiguration({
      url: `https://${PRODUCTION_SUPABASE_PROJECT_REF}.supabase.co`,
      anonKey: jwt({ ref: PRODUCTION_SUPABASE_PROJECT_REF, role: "anon" }),
      nodeEnvironment: "development",
    })).toThrow("PREVIEW_SUPABASE_PROJECT_REF");
  });

  it("does not allow local development to use the production project ref", () => {
    expect(() => resolveSupabaseConfiguration({
      url: `https://${PRODUCTION_SUPABASE_PROJECT_REF}.supabase.co`,
      anonKey: jwt({ ref: PRODUCTION_SUPABASE_PROJECT_REF, role: "anon" }),
      nodeEnvironment: "development",
      previewProjectRef: PRODUCTION_SUPABASE_PROJECT_REF,
    })).toThrow("separate test Supabase project");
  });

  it("leaves production Supabase configuration unchanged", () => {
    const environment = {
      url: `https://${PRODUCTION_SUPABASE_PROJECT_REF}.supabase.co`,
      anonKey: jwt({ ref: PRODUCTION_SUPABASE_PROJECT_REF, role: "anon" }),
      vercelEnvironment: "production",
      nodeEnvironment: "production",
    };
    expect(resolveSupabaseConfiguration(environment)).toEqual({
      url: environment.url,
      anonKey: environment.anonKey,
    });
  });
});
