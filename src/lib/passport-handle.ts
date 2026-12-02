export const ACCOUNT_HANDLE_PATTERN = "[a-z0-9_]([a-z0-9._]{0,28}[a-z0-9_])?";
const handlePattern = new RegExp(`^${ACCOUNT_HANDLE_PATTERN}$`);

export function isPassportHandle(value: string): boolean { return handlePattern.exec(value)?.[0] === value; }

/** Email is used only in the verified owner's browser/server session, never published. */
export function emailAliasHandle(email: string | undefined): string {
  return (email?.split("@")[0] ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9._]/g, "").replace(/^\.+/, "").slice(0, 30).replace(/\.+$/, "") || "traveller";
}

/** Only offer these after the original alias has been checked and is taken. */
export function cleanHandleAlternatives(alias: string): string[] {
  const base = emailAliasHandle(alias);
  return [...new Set([
    `${base.slice(0, 22).replace(/\.+$/, "")}.travels`,
    base.replace(/\./g, "_"),
    `${base.slice(0, 22).replace(/\.+$/, "")}.journal`,
  ])].filter(value => value !== base && isPassportHandle(value));
}
