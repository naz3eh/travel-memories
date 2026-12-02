export function normalizeSearch(value: string): string {
  return value.replace(/[\u{1F1E6}-\u{1F1FF}]/gu, letter => String.fromCharCode(letter.codePointAt(0)! - 0x1f1e6 + 65))
    .normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function oneEditAway(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++edits > 1) return false;
    if (a.length >= b.length) i++;
    if (b.length >= a.length) j++;
  }
  return edits + Number(i < a.length || j < b.length) <= 1;
}

export function matchesSearch(query: string, fields: readonly string[]): boolean {
  const q = normalizeSearch(query);
  if (!q) return true;
  const terms = fields.map(normalizeSearch);
  if (terms.some(term => term.includes(q) || term.replace(/ /g, "").includes(q.replace(/ /g, "")))) return true;
  const words = terms.flatMap(term => term.split(" "));
  return q.split(" ").every(part => words.some(word => word.startsWith(part) ||
    (part.length >= 4 && oneEditAway(part, word.slice(0, Math.max(part.length, word.length <= part.length + 1 ? word.length : part.length))))));
}
