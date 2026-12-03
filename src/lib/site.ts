// The one public origin for absolute URLs (metadata, share links) and the
// address printed on share cards. NEXT_PUBLIC_ so server and browser agree.
const FALLBACK_SITE_URL = "https://passport.naz3eh.com";

export function resolveSiteUrl(value: string | undefined): string {
  try {
    if (value?.trim()) return new URL(value.trim()).origin;
  } catch { /* Malformed value: use the production domain. */ }
  return FALLBACK_SITE_URL;
}

export const SITE_URL = resolveSiteUrl(process.env.NEXT_PUBLIC_SITE_URL);
/** Host shown in copy and on cards, e.g. "passport.naz3eh.com". */
export const SITE_HOST = new URL(SITE_URL).host;

export function siteUrl(path: string): URL {
  return new URL(path, SITE_URL);
}
