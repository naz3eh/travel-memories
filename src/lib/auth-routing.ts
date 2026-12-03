const relativeOrigin = "https://travel-memories.invalid";

/** Never let a login URL become an open redirect, including encoded slashes. */
export function safeNextPath(value: string | null | undefined): string | null {
  if (!value || value.length > 2048 || !value.startsWith("/") || /[\\\u0000-\u0020\u007f]/.test(value)) return null;
  try {
    const decoded = decodeURIComponent(value);
    if (decoded.startsWith("//") || /[\\\u0000-\u001f\u007f]/.test(decoded)) return null;
    const url = new URL(value, relativeOrigin);
    if (url.origin !== relativeOrigin || url.pathname.startsWith("//") || url.pathname === "/" || /^\/auth(?:\/|$)/i.test(decodeURIComponent(url.pathname))) return null;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch { return null; }
}

export function postSignInPath(username: string | null, hasCountries: boolean, next?: string | null): string {
  return safeNextPath(next) ?? (username && hasCountries ? `/@${encodeURIComponent(username)}` : "/onboarding/countries");
}

export function signInHref(next?: string | null): string {
  const path = safeNextPath(next);
  return path ? `/onboarding?next=${encodeURIComponent(path)}` : "/onboarding";
}
