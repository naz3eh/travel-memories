/** Same rule as the database: only Google profile-photo URLs are ever shown as avatars. */
const GOOGLE_PHOTO = /^https:\/\/[a-z0-9-]+\.googleusercontent\.com\/[^\s"'<>]+$/;

/**
 * A Google profile-photo URL, or undefined. With `size`, asks Google for a square
 * crop at that many pixels (its `=s96-c` suffix) so large avatars stay sharp.
 */
export function googleAvatarUrl(value: unknown, size?: number): string | undefined {
  if (typeof value !== "string" || !GOOGLE_PHOTO.test(value)) return undefined;
  if (!size) return value;
  const suffix = `=s${Math.round(size)}-c`;
  return /=s\d+(-c)?$/.test(value) ? value.replace(/=s\d+(-c)?$/, suffix) : value.includes("=") ? value : `${value}${suffix}`;
}
