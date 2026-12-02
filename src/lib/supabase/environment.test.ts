import { describe, expect, it } from "vitest";
import {
  PRODUCTION_SUPABASE_PROJECT_REF,
  resolveSupabaseConfiguration,
  type SupabaseEnvironment,
} from "./environment";

const jwt = (claims: Record<string, string>) =>
  `header.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.signature`;

const previewEnvironment = (overrides: Partial<SupabaseEnvironment> = {}): SupabaseEnvironment => ({
  url: "https://previewref.supabase.co",
  anonKey: jwt({ ref: "previewref", role: "anon" }),
  vercelEnvironment: "preview",
  nodeEnvironment: "production",
  previewProjectRef: "previewref",
  ...overrides,
});

describe("isolated Supabase configuration", () => {
  it("accepts a preview URL and anonymous key matching the explicit ref", () => {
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
      .toThrow("require an isolated Supabase URL and anon key");
  });

  it("rejects the production project ref", () => {
    expect(() => resolveSupabaseConfiguration(previewEnvironment({
      url: `https://${PRODUCTION_SUPABASE_PROJECT_REF}.supabase.co`,
      anonKey: jwt({ ref: PRODUCTION_SUPABASE_PROJECT_REF, role: "anon" }),
      previewProjectRef: PRODUCTION_SUPABASE_PROJECT_REF,
    }))).toThrow("production Supabase project");
  });

  it("rejects the production URL even when a different preview ref is configured", () => {
    expect(() => resolveSupabaseConfiguration(previewEnvironment({
      url: `https://${PRODUCTION_SUPABASE_PROJECT_REF}.supabase.co`,
      anonKey: jwt({ ref: PRODUCTION_SUPABASE_PROJECT_REF, role: "anon" }),
    }))).toThrow("must match the isolated Supabase project ref");
  });

  it("rejects a URL that does not match the isolated project ref", () => {
    expect(() => resolveSupabaseConfiguration(previewEnvironment({
      url: "https://anotherref.supabase.co",
    }))).toThrow("must match the isolated Supabase project ref");
  });

  it("rejects a JWT anon key issued for a different project", () => {
    expect(() => resolveSupabaseConfiguration(previewEnvironment({
      anonKey: jwt({ ref: "anotherref", role: "anon" }),
    }))).toThrow("public key for the isolated Supabase project");
  });

  it("rejects a JWT service-role key in the public anon-key setting", () => {
    expect(() => resolveSupabaseConfiguration(previewEnvironment({
      anonKey: jwt({ ref: "previewref", role: "service_role" }),
    }))).toThrow("public key for the isolated Supabase project");
  });

  it("accepts a publishable key when the preview URL matches the explicit ref", () => {
    expect(resolveSupabaseConfiguration(previewEnvironment({
      anonKey: "sb_publishable_preview_key",
    }))).toMatchObject({ url: "https://previewref.supabase.co" });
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

  it("requires explicit isolated identity for configured local development", () => {
    expect(() => resolveSupabaseConfiguration({
      url: `https://${PRODUCTION_SUPABASE_PROJECT_REF}.supabase.co`,
      anonKey: jwt({ ref: PRODUCTION_SUPABASE_PROJECT_REF, role: "anon" }),
      nodeEnvironment: "development",
    })).toThrow("PREVIEW_SUPABASE_PROJECT_REF");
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
