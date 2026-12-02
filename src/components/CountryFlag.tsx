import { getCountryByCode } from "@/lib/countries";

/** Local SVG artwork, independent of operating-system emoji support. */
export function CountryFlag({ code }: { code?: string }) {
  const country = code ? getCountryByCode(code) : undefined;
  if (!country) return null;
  return <img className="country-flag" src={`/assets/flags/v1/${country.code.toLowerCase()}.svg`}
    alt={`${country.name} flag`} width="24" height="18" loading="lazy" decoding="async" />;
}
