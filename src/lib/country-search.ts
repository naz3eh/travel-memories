import { COUNTRIES } from "./countries";
import { matchesSearch } from "./search";
import type { CountryInfo } from "./types";

const aliases: Record<string, readonly string[]> = {
  AE: ["UAE", "Emirates", "Dubai", "Abu Dhabi"],
  GB: ["UK", "Britain", "Great Britain", "England", "Scotland", "Wales", "London"],
  US: ["USA", "United States of America", "America", "New York", "Los Angeles"],
  IN: ["Bharat", "Mumbai", "Bombay", "Delhi", "Bengaluru"],
  GE: ["Tbilisi"], JP: ["Tokyo", "Osaka"], KR: ["South Korea", "Seoul"],
  KP: ["North Korea"], CZ: ["Czechia", "Prague"], TR: ["Turkiye", "Türkiye", "Istanbul"],
  NL: ["Holland", "Amsterdam"], DE: ["Deutschland", "Berlin"], GR: ["Hellas", "Athens"],
  TH: ["Bangkok"], VN: ["Vietnam", "Hanoi", "Saigon"], MY: ["Kuala Lumpur"],
  SG: ["Singapore"], FR: ["Paris"], IT: ["Rome"], ES: ["Madrid", "Barcelona"],
  AU: ["Sydney", "Melbourne"], NZ: ["Aotearoa", "Auckland"], CA: ["Toronto", "Vancouver"],
  CH: ["Swiss", "Zurich", "Geneva"], PT: ["Lisbon"], ZA: ["Cape Town", "Johannesburg"],
};

export const countryOptions = COUNTRIES.map(country => ({
  value: country.code,
  label: country.name,
  countryCode: country.code,
  keywords: [country.code, country.defaultPort ?? "", ...(aliases[country.code] ?? [])],
}));

export function countryMatchesSearch(country: CountryInfo, query: string): boolean {
  return matchesSearch(query, [country.name, country.code, country.defaultPort ?? "", ...(aliases[country.code] ?? [])]);
}
