export const PRODUCTION_SUPABASE_PROJECT_REF = "lwqqrwnwycnxuulkhqwu";
export const PREVIEW_SUPABASE_BRANCH = "devin/v4-feedback";

export type SupabaseEnvironment = {
  url?: string;
  anonKey?: string;
  vercelEnvironment?: string;
  vercelGitCommitRef?: string;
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

function validatePreviewProject(
  url: string,
  anonKey: string,
  previewProjectRef: string | undefined,
  vercelEnvironment: string | undefined,
  vercelGitCommitRef: string | undefined,
): void {
  const expectedRef = previewProjectRef?.trim();
  if (!expectedRef || !/^[a-z0-9]+$/.test(expectedRef)) {
    throw new Error("Preview Supabase configuration requires PREVIEW_SUPABASE_PROJECT_REF.");
  }
  if (vercelEnvironment === "preview") {
    if (vercelGitCommitRef?.trim() !== PREVIEW_SUPABASE_BRANCH) {
      throw new Error(`Preview Supabase access is limited to the ${PREVIEW_SUPABASE_BRANCH} branch.`);
    }
    if (expectedRef !== PRODUCTION_SUPABASE_PROJECT_REF) {
      throw new Error("Vercel preview Supabase configuration must use the approved project ref.");
    }
  } else if (expectedRef === PRODUCTION_SUPABASE_PROJECT_REF) {
    throw new Error("The production Supabase project is only allowed on the pinned Vercel preview branch.");
  }

  const actualRef = projectRefFromUrl(url);
  if (!actualRef || actualRef !== expectedRef) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL must match PREVIEW_SUPABASE_PROJECT_REF.");
  }
  if (!isPublicKeyForProject(anonKey, expectedRef)) {
    throw new Error("NEXT_PUBLIC_SUPABASE_ANON_KEY must be a public key for the configured project.");
  }
}

export function resolveSupabaseConfiguration(
  environment: SupabaseEnvironment,
): SupabaseConfiguration | null {
  const url = environment.url?.trim();
  const anonKey = environment.anonKey?.trim();
  const vercelEnvironment = environment.vercelEnvironment?.trim();
  const isProduction = vercelEnvironment === "production";
  if (vercelEnvironment === "preview") {
    if (environment.vercelGitCommitRef?.trim() !== PREVIEW_SUPABASE_BRANCH) {
      throw new Error(`Preview Supabase access is limited to the ${PREVIEW_SUPABASE_BRANCH} branch.`);
    }
    if (environment.previewProjectRef?.trim() !== PRODUCTION_SUPABASE_PROJECT_REF) {
      throw new Error("Vercel preview requires PREVIEW_SUPABASE_PROJECT_REF to equal the approved project ref.");
    }
  }
  const isIsolatedEnvironment = !isProduction && (
    vercelEnvironment === "preview" ||
    vercelEnvironment === "development" ||
    environment.nodeEnvironment === "development" ||
    Boolean(environment.previewProjectRef?.trim())
  );

  if (!url && !anonKey) {
    if (vercelEnvironment === "preview") {
      throw new Error("Preview deployments require a Supabase URL and anon key.");
    }
    return null;
  }
  if (!url || !anonKey) {
    if (vercelEnvironment === "preview" || environment.previewProjectRef?.trim()) {
      throw new Error("Preview Supabase URL and anon key must be configured together.");
    }
    return null;
  }

  if (isIsolatedEnvironment) {
    validatePreviewProject(
      url,
      anonKey,
      environment.previewProjectRef,
      vercelEnvironment,
      environment.vercelGitCommitRef,
    );
  }

  return { url, anonKey };
}

export function getSupabaseConfiguration(): SupabaseConfiguration | null {
  return resolveSupabaseConfiguration({
    url: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    anonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
    vercelEnvironment: process.env.NEXT_PUBLIC_VERCEL_ENV ?? "",
    vercelGitCommitRef: process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_REF ?? "",
    nodeEnvironment: process.env.NODE_ENV ?? "",
    previewProjectRef: process.env.NEXT_PUBLIC_PREVIEW_SUPABASE_PROJECT_REF ?? "",
  });
}
