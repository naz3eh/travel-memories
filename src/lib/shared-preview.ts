import { PRODUCTION_SUPABASE_PROJECT_REF } from "./supabase/environment";
import type { Profile } from "./types";

export function isSharedDatabasePreview(
  scope = process.env.NEXT_PUBLIC_VERCEL_ENV,
  projectRef = process.env.NEXT_PUBLIC_PREVIEW_SUPABASE_PROJECT_REF,
): boolean {
  return scope?.trim() === "preview" && projectRef?.trim() === PRODUCTION_SUPABASE_PROJECT_REF;
}

/** Older production clients cannot serve renamed/dotted existing handles yet. */
export function preserveSharedPreviewHandle<T extends Pick<Profile, "username" | "usernameSource">>(
  draft: T,
  existing: Pick<Profile, "username" | "usernameSource"> | undefined,
  sharedPreview = isSharedDatabasePreview(),
): T {
  return sharedPreview && existing
    ? { ...draft, username: existing.username, usernameSource: existing.usernameSource }
    : draft;
}
