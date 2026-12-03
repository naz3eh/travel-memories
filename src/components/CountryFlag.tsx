import { getCountryByCode } from "@/lib/countries";

/** Local SVG artwork, independent of operating-system emoji support. */
export function CountryFlag({ code, decorative = false }: { code?: string; decorative?: boolean }) {
  const country = code ? getCountryByCode(code) : undefined;
  if (!country) return null;
  return <img className="country-flag" src={`/assets/flags/v1/${country.code.toLowerCase()}.svg`}
    alt={decorative ? "" : `${country.name} flag`} aria-hidden={decorative || undefined} width="24" height="18" loading="lazy" decoding="async" />;
}
