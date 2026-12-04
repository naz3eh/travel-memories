export const ACCOUNT_HANDLE_PATTERN = "[a-z0-9_]([a-z0-9._]{0,28}[a-z0-9_])?";
const handlePattern = new RegExp(`^${ACCOUNT_HANDLE_PATTERN}$`);

export function isPassportHandle(value: string): boolean { return handlePattern.exec(value)?.[0] === value; }

/** Email is used only in the verified owner's browser/server session, never published. */
export function emailAliasHandle(email: string | undefined): string {
  return (email?.split("@")[0] ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9._]/g, "").replace(/^\.+/, "").slice(0, 30).replace(/\.+$/, "") || "traveller";
}

const letterWords = (value: string) => value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
  .toLowerCase().split(/[^a-z]+/).filter(Boolean);

/**
 * Only offer these after `taken` has been checked and is taken. Built from the
 * person's name first, then the taken handle, as letters only: never digits,
 * which read as a generated suffix (e.g. _a1582730).
 */
export function cleanHandleAlternatives(taken: string, displayName = ""): string[] {
  const name = letterWords(displayName).slice(0, 2);
  const handle = letterWords(taken).slice(0, 2);
  const first = (name[0] ?? handle[0] ?? "traveller").slice(0, 22);
  return [...new Set([
    name.join("."), name.join("_"), handle.join("."), handle.join("_"),
    `${first}_travels`, `${first}.journal`,
  ])].map(value => value.slice(0, 30)).filter(value => value !== taken && isPassportHandle(value)).slice(0, 4);
}
