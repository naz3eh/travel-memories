type Environment = Record<string, string | undefined>;
const productionProjectRef = "lwqqrwnwycnxuulkhqwu";

/** Server-only opt-in bound to a specific non-production Supabase project. */
export function isPreviewAccountDeletionEnabled(env: Environment = process.env): boolean {
  if (env.ENABLE_PREVIEW_ACCOUNT_DELETION !== "true") return false;
  if (env.VERCEL_ENV !== "preview" && !(env.NODE_ENV === "development" && !env.VERCEL_ENV)) return false;
  const ref = env.PREVIEW_SUPABASE_PROJECT_REF;
  if (!ref || !/^[a-z0-9]{20}$/.test(ref) || ref === productionProjectRef) return false;
  try {
    const url = new URL(env.NEXT_PUBLIC_SUPABASE_URL ?? "");
    return url.protocol === "https:" && url.host === `${ref}.supabase.co` && url.pathname === "/" && !url.username && !url.password && !url.search && !url.hash;
  } catch { return false; }
}
