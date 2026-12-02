export function countryPercentileMatches(text, country, fromOCR = false) {
  const normalize = (value) => value.normalize("NFKD").replace(/\p{M}/gu, "")
    .replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim().toLowerCase();
  const normalizeCountry = (value) => {
    const name = normalize(value);
    return fromOCR ? name.replace(/[\s:;|·•–—-]+$/, "").replace(/[il]/g, "i") : name;
  };
  const separator = fromOCR ? "[:;|·•–—-]*" : "·";
  const line = new RegExp(`\\btop\\s+\\d+\\s*%\\s+in\\s+(.+?)(?=\\s*${separator}\\s*top\\s+\\d+\\s*%\\s+worldwide|$)`, "g");
  return [...normalize(text).matchAll(line)].some(([, name]) => normalizeCountry(name) === normalizeCountry(country));
}
