/**
 * RFC 4180 CSV parser with UTF-8 BOM stripping and quoted-field support.
 */
export function parseCsvRows(raw: string): string[][] {
  const input = raw.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (inQuotes) {
      if (ch === '"') {
        if (input[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\r") {
      if (input[i + 1] === "\n") i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (ch === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }

  if (inQuotes) throw new Error("A quoted CSV field was not closed.");

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((r) => r.some((cell) => cell.trim() !== ""));
}

export function escapeCsvCell(value: string | number | undefined | null): string {
  const str = value == null ? "" : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function validateAndFormatDate(y: number, m: number, d: number): string | null {
  if (y < 1900 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return null;
  }
  return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/**
 * Normalize common CSV date strings (ISO, ISO datetime, Excel M/D/YYYY, DD.MM.YYYY, YYYY) to YYYY-MM-DD.
 * Rejects impossible calendar dates such as 2025-02-29.
 */
export function normalizeDateString(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // YYYY-MM-DD or YYYY-MM-DDTHH:MM or YYYY-MM-DD HH:MM:SS
  const isoMatch = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    return validateAndFormatDate(Number(isoMatch[1]), Number(isoMatch[2]), Number(isoMatch[3]));
  }

  // DD.MM.YYYY
  const dotMatch = trimmed.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})/);
  if (dotMatch) {
    return validateAndFormatDate(Number(dotMatch[3]), Number(dotMatch[2]), Number(dotMatch[1]));
  }

  // Excel US M/D/YYYY or M/D/YY
  const slashMatch = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
  if (slashMatch) {
    const [, m, d, yRaw] = slashMatch;
    const year =
      yRaw.length === 2
        ? Number(yRaw) >= 50
          ? Number(`19${yRaw}`)
          : Number(`20${yRaw}`)
        : Number(yRaw);
    return validateAndFormatDate(year, Number(m), Number(d));
  }

  // Year-only fallback -> YYYY-01-01
  const yearOnly = trimmed.match(/^(\d{4})$/);
  if (yearOnly) {
    return validateAndFormatDate(Number(yearOnly[1]), 1, 1);
  }

  return null;
}

export function extractTimeString(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  const match = raw.trim().match(/(?:T|\s|^)(\d{2}:\d{2})/);
  return match ? match[1] : undefined;
}
