export const PRODUCTION_SUPABASE_PROJECT_REF = "lwqqrwnwycnxuulkhqwu";

export type SupabaseEnvironment = {
  url?: string;
  anonKey?: string;
  vercelEnvironment?: string;
  nodeEnvironment?: string;
  previewProjectRef?: string;
};

export type SupabaseConfiguration = {
  url: string;
  anonKey: string;
};

function projectRefFromUrl(value: string): string | null {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }

  if (url.protocol !== "https:" || url.username || url.password) return null;
  return url.hostname.match(/^([a-z0-9]+)\.supabase\.co$/)?.[1] ?? null;
}

function jwtClaims(value: string): Record<string, unknown> | null {
  const payload = value.split(".")[1];
  if (!payload) return null;

  try {
    const normalized = payload.replace(/-/g, "+").replace(/_/g, "/");
    const decoded = atob(normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "="));
    const claims = JSON.parse(decoded);
    return claims && typeof claims === "object" && !Array.isArray(claims) ? claims : null;
  } catch {
    return null;
  }
}

function isPublicKeyForProject(key: string, projectRef: string): boolean {
  if (/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) return true;
  const claims = jwtClaims(key);
  return claims?.ref === projectRef && claims.role === "anon";
}

function validateIsolatedProject(
  url: string,
  anonKey: string,
  previewProjectRef: string | undefined,
): void {
  const expectedRef = previewProjectRef?.trim();
  if (!expectedRef || !/^[a-z0-9]+$/.test(expectedRef)) {
    throw new Error("Isolated Supabase configuration requires PREVIEW_SUPABASE_PROJECT_REF.");
  }
  if (expectedRef === PRODUCTION_SUPABASE_PROJECT_REF) {
    throw new Error("The production Supabase project cannot be used for preview or development.");
  }

  const actualRef = projectRefFromUrl(url);
  if (!actualRef || actualRef === PRODUCTION_SUPABASE_PROJECT_REF || actualRef !== expectedRef) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL must match the isolated Supabase project ref.");
  }
  if (!isPublicKeyForProject(anonKey, expectedRef)) {
    throw new Error("NEXT_PUBLIC_SUPABASE_ANON_KEY must be a public key for the isolated Supabase project.");
  }
}

export function resolveSupabaseConfiguration(
  environment: SupabaseEnvironment,
): SupabaseConfiguration | null {
  const url = environment.url?.trim();
  const anonKey = environment.anonKey?.trim();
  const vercelEnvironment = environment.vercelEnvironment?.trim();
  const isProduction = vercelEnvironment === "production";
  const isIsolatedEnvironment = !isProduction && (
    vercelEnvironment === "preview" ||
    vercelEnvironment === "development" ||
    environment.nodeEnvironment === "development" ||
    Boolean(environment.previewProjectRef?.trim())
  );

  if (!url && !anonKey) {
    if (vercelEnvironment === "preview") {
      throw new Error("Preview deployments require an isolated Supabase URL and anon key.");
    }
    return null;
  }
  if (!url || !anonKey) {
    if (vercelEnvironment === "preview" || environment.previewProjectRef?.trim()) {
      throw new Error("Isolated Supabase URL and anon key must be configured together.");
    }
    return null;
  }

  if (isIsolatedEnvironment) {
    validateIsolatedProject(url, anonKey, environment.previewProjectRef);
  }

  return { url, anonKey };
}

export function getSupabaseConfiguration(): SupabaseConfiguration | null {
  return resolveSupabaseConfiguration({
    url: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    anonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
    vercelEnvironment: process.env.NEXT_PUBLIC_VERCEL_ENV ?? "",
    nodeEnvironment: process.env.NODE_ENV ?? "",
    previewProjectRef: process.env.NEXT_PUBLIC_PREVIEW_SUPABASE_PROJECT_REF ?? "",
  });
}
