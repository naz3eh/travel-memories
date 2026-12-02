import type { Continent, CountryInfo, RarityTier } from "./types";

// World Bank ST.INT.ARVL 2019 frozen rarity_2019_v1
// Anchor: France (217.9M) = 0.00, Tuvalu (~3,600) = 1.00, Missing = 0.50
export const RARITY_VERSION = "rarity_2019_v1";

function flagEmoji(code: string): string {
  return code
    .toUpperCase()
    .replace(/./g, (ch) => String.fromCodePoint(127397 + ch.charCodeAt(0)));
}

type RawCountry = [
  code: string,
  name: string,
  continent: Continent,
  lat: number,
  lng: number,
  rarity: number,
  defaultPort?: string,
  isTerritory?: boolean,
];

const RAW_COUNTRIES: RawCountry[] = [
  // Asia
  ["AF", "Afghanistan", "Asia", 33.94, 67.71, 0.88, "KBL"],
  ["AM", "Armenia", "Asia", 40.07, 45.04, 0.44, "EVN"],
  ["AZ", "Azerbaijan", "Asia", 40.14, 47.58, 0.40, "GYD"],
  ["BH", "Bahrain", "Asia", 26.07, 50.56, 0.34, "BAH"],
  ["BD", "Bangladesh", "Asia", 23.68, 90.36, 0.61, "DAC"],
  ["BT", "Bhutan", "Asia", 27.51, 90.43, 0.62, "PBH"],
  ["BN", "Brunei", "Asia", 4.54, 114.73, 0.58, "BWN"],
  ["KH", "Cambodia", "Asia", 12.57, 104.99, 0.31, "PNH"],
  ["CN", "China", "Asia", 35.86, 104.20, 0.04, "PEK"],
  ["CY", "Cyprus", "Asia", 35.13, 33.43, 0.36, "LCA"],
  // Use the European travel-region convention for transcontinental Georgia.
  ["GE", "Georgia", "Europe", 42.32, 43.36, 0.31, "TBS"],
  ["IN", "India", "Asia", 20.59, 78.96, 0.22, "BOM"],
  ["ID", "Indonesia", "Asia", -0.79, 113.92, 0.24, "DPS"],
  ["IR", "Iran", "Asia", 32.43, 53.69, 0.30, "IKA"],
  ["IQ", "Iraq", "Asia", 33.22, 43.68, 0.50, "BGW"],
  ["IL", "Israel", "Asia", 31.05, 34.85, 0.35, "TLV"],
  ["JP", "Japan", "Asia", 36.20, 138.25, 0.17, "NRT"],
  ["JO", "Jordan", "Asia", 30.59, 36.24, 0.34, "AMM"],
  ["KZ", "Kazakhstan", "Asia", 48.02, 66.92, 0.30, "ALA"],
  ["KW", "Kuwait", "Asia", 29.31, 47.48, 0.32, "KWI"],
  ["KG", "Kyrgyzstan", "Asia", 41.20, 74.77, 0.30, "FRU"],
  ["LA", "Laos", "Asia", 19.86, 102.50, 0.36, "VTE"],
  ["LB", "Lebanon", "Asia", 33.85, 35.86, 0.44, "BEY"],
  ["MY", "Malaysia", "Asia", 4.21, 101.98, 0.19, "KUL"],
  ["MV", "Maldives", "Asia", 3.20, 73.22, 0.45, "MLE"],
  ["MN", "Mongolia", "Asia", 46.86, 103.85, 0.54, "ULN"],
  ["MM", "Myanmar", "Asia", 21.91, 95.96, 0.37, "RGN"],
  ["NP", "Nepal", "Asia", 28.39, 84.12, 0.48, "KTM"],
  ["KP", "North Korea", "Asia", 40.34, 127.51, 0.86, "FNJ"],
  ["OM", "Oman", "Asia", 21.51, 55.92, 0.39, "MCT"],
  ["PK", "Pakistan", "Asia", 30.38, 69.35, 0.55, "ISB"],
  ["PS", "Palestine", "Asia", 31.95, 35.23, 0.52, "JRS"],
  ["PH", "Philippines", "Asia", 12.88, 121.77, 0.30, "MNL"],
  ["QA", "Qatar", "Asia", 25.35, 51.18, 0.42, "DOH"],
  ["SA", "Saudi Arabia", "Asia", 23.89, 45.08, 0.22, "RUH"],
  ["SG", "Singapore", "Asia", 1.35, 103.82, 0.22, "SIN"],
  ["KR", "South Korea", "Asia", 35.91, 127.77, 0.23, "ICN"],
  ["LK", "Sri Lanka", "Asia", 7.87, 80.77, 0.44, "CMB"],
  ["SY", "Syria", "Asia", 34.80, 38.99, 0.50, "DAM"],
  ["TJ", "Tajikistan", "Asia", 38.86, 71.28, 0.48, "DYU"],
  ["TH", "Thailand", "Asia", 15.87, 100.99, 0.15, "BKK"],
  ["TL", "Timor-Leste", "Asia", -8.87, 125.73, 0.72, "DIL"],
  ["TR", "Türkiye", "Asia", 38.96, 35.24, 0.13, "IST"],
  ["TM", "Turkmenistan", "Asia", 38.97, 59.56, 0.88, "ASB"],
  ["AE", "United Arab Emirates", "Asia", 23.42, 53.85, 0.21, "DXB"],
  ["UZ", "Uzbekistan", "Asia", 41.38, 64.59, 0.31, "TAS"],
  ["VN", "Vietnam", "Asia", 14.06, 108.28, 0.23, "SGN"],
  ["YE", "Yemen", "Asia", 15.55, 48.52, 0.78, "SAH"],
  // Territories in Asia
  ["HK", "Hong Kong", "Asia", 22.32, 114.17, 0.12, "HKG", true],
  ["MO", "Macao", "Asia", 22.20, 113.54, 0.16, "MFM", true],
  ["TW", "Taiwan", "Asia", 23.70, 120.96, 0.26, "TPE", true],

  // Europe
  ["AL", "Albania", "Europe", 41.15, 20.17, 0.32, "TIA"],
  ["AD", "Andorra", "Europe", 42.55, 1.60, 0.31, "AND"],
  ["AT", "Austria", "Europe", 47.52, 14.55, 0.17, "VIE"],
  ["BY", "Belarus", "Europe", 53.71, 27.95, 0.27, "MSQ"],
  ["BE", "Belgium", "Europe", 50.50, 4.47, 0.28, "BRU"],
  ["BA", "Bosnia and Herzegovina", "Europe", 43.92, 17.68, 0.48, "SJJ"],
  ["BG", "Bulgaria", "Europe", 42.73, 25.49, 0.26, "SOF"],
  ["HR", "Croatia", "Europe", 45.10, 15.20, 0.13, "ZAG"],
  ["CZ", "Czechia", "Europe", 49.82, 15.47, 0.16, "PRG"],
  ["DK", "Denmark", "Europe", 56.26, 9.50, 0.17, "CPH"],
  ["EE", "Estonia", "Europe", 58.60, 25.01, 0.34, "TLL"],
  ["FI", "Finland", "Europe", 61.92, 25.75, 0.34, "HEL"],
  ["FR", "France", "Europe", 46.23, 2.21, 0.00, "CDG"],
  ["DE", "Germany", "Europe", 51.17, 10.45, 0.15, "FRA"],
  ["GR", "Greece", "Europe", 39.07, 21.82, 0.17, "ATH"],
  ["HU", "Hungary", "Europe", 47.16, 19.50, 0.11, "BUD"],
  ["IS", "Iceland", "Europe", 64.96, -19.02, 0.43, "KEF"],
  ["IE", "Ireland", "Europe", 53.41, -8.24, 0.27, "DUB"],
  ["IT", "Italy", "Europe", 41.87, 12.57, 0.07, "FCO"],
  ["XK", "Kosovo", "Europe", 42.60, 20.90, 0.56, "PRN"],
  ["LV", "Latvia", "Europe", 56.88, 24.60, 0.30, "RIX"],
  ["LI", "Liechtenstein", "Europe", 47.17, 9.56, 0.70, "VAD"],
  ["LT", "Lithuania", "Europe", 55.17, 23.88, 0.33, "VNO"],
  ["LU", "Luxembourg", "Europe", 49.82, 6.13, 0.50, "LUX"],
  ["MT", "Malta", "Europe", 35.94, 14.38, 0.40, "MLA"],
  ["MD", "Moldova", "Europe", 47.41, 28.37, 0.67, "RMO"],
  ["MC", "Monaco", "Europe", 43.75, 7.41, 0.59, "MCM"],
  ["ME", "Montenegro", "Europe", 42.71, 19.37, 0.41, "TGD"],
  ["NL", "Netherlands", "Europe", 52.13, 5.29, 0.21, "AMS"],
  ["MK", "North Macedonia", "Europe", 41.61, 21.75, 0.53, "SKP"],
  ["NO", "Norway", "Europe", 60.47, 8.47, 0.33, "OSL"],
  ["PL", "Poland", "Europe", 51.92, 19.15, 0.08, "WAW"],
  ["PT", "Portugal", "Europe", 39.40, -8.22, 0.20, "LIS"],
  ["RO", "Romania", "Europe", 45.94, 24.97, 0.26, "OTP"],
  ["RU", "Russia", "Europe", 61.52, 105.32, 0.20, "SVO"],
  ["SM", "San Marino", "Europe", 43.94, 12.46, 0.44, "SMR"],
  ["RS", "Serbia", "Europe", 44.02, 21.01, 0.44, "BEG"],
  ["SK", "Slovakia", "Europe", 48.67, 19.70, 0.24, "BTS"],
  ["SI", "Slovenia", "Europe", 46.15, 15.00, 0.35, "LJU"],
  ["ES", "Spain", "Europe", 40.46, -3.75, 0.05, "MAD"],
  ["SE", "Sweden", "Europe", 60.13, 18.64, 0.31, "ARN"],
  ["CH", "Switzerland", "Europe", 46.82, 8.23, 0.27, "ZRH"],
  ["UA", "Ukraine", "Europe", 48.38, 31.17, 0.25, "KBP"],
  ["GB", "United Kingdom", "Europe", 55.38, -3.44, 0.15, "LHR"],
  ["VA", "Vatican City", "Europe", 41.90, 12.45, 0.35, "VAT"],
  // Territories in Europe
  ["FO", "Faroe Islands", "Europe", 61.89, -6.91, 0.68, "FAE", true],
  ["GI", "Gibraltar", "Europe", 36.14, -5.35, 0.42, "GIB", true],

  // North America
  ["AG", "Antigua and Barbuda", "North America", 17.06, -61.80, 0.49, "ANU"],
  ["BS", "Bahamas", "North America", 25.03, -77.40, 0.31, "NAS"],
  ["BB", "Barbados", "North America", 13.19, -59.54, 0.51, "BGI"],
  ["BZ", "Belize", "North America", 17.19, -88.50, 0.46, "BZE"],
  ["CA", "Canada", "North America", 56.13, -106.35, 0.17, "YYZ"],
  ["CR", "Costa Rica", "North America", 9.75, -83.75, 0.39, "SJO"],
  ["CU", "Cuba", "North America", 21.52, -77.78, 0.36, "HAV"],
  ["DM", "Dominica", "North America", 15.41, -61.37, 0.60, "DOM"],
  ["DO", "Dominican Republic", "North America", 18.74, -70.16, 0.30, "PUJ"],
  ["SV", "El Salvador", "North America", 13.79, -88.90, 0.41, "SAL"],
  ["GD", "Grenada", "North America", 12.12, -61.68, 0.55, "GND"],
  ["GT", "Guatemala", "North America", 15.78, -90.23, 0.41, "GUA"],
  ["HT", "Haiti", "North America", 18.97, -72.29, 0.52, "PAP"],
  ["HN", "Honduras", "North America", 15.20, -86.24, 0.42, "TGU"],
  ["JM", "Jamaica", "North America", 18.11, -77.30, 0.36, "MBJ"],
  ["MX", "Mexico", "North America", 23.63, -102.55, 0.08, "MEX"],
  ["NI", "Nicaragua", "North America", 12.87, -85.21, 0.46, "MGA"],
  ["PA", "Panama", "North America", 8.54, -80.78, 0.41, "PTY"],
  ["KN", "Saint Kitts and Nevis", "North America", 17.36, -62.78, 0.48, "SKB"],
  ["LC", "Saint Lucia", "North America", 13.91, -60.98, 0.49, "UVF"],
  ["VC", "Saint Vincent and the Grenadines", "North America", 12.98, -61.29, 0.57, "SVD"],
  ["TT", "Trinidad and Tobago", "North America", 10.69, -61.22, 0.56, "POS"],
  ["US", "United States", "North America", 37.09, -95.71, 0.03, "JFK"],
  // Territories in North America
  ["AW", "Aruba", "North America", 12.52, -69.97, 0.44, "AUA", true],
  ["BM", "Bermuda", "North America", 32.31, -64.75, 0.52, "BDA", true],
  ["KY", "Cayman Islands", "North America", 19.31, -81.25, 0.42, "GCM", true],
  ["CW", "Curaçao", "North America", 12.17, -68.99, 0.48, "CUR", true],
  ["GL", "Greenland", "North America", 71.71, -42.60, 0.72, "GOH", true],
  ["PR", "Puerto Rico", "North America", 18.22, -66.59, 0.34, "SJU", true],
  ["VI", "U.S. Virgin Islands", "North America", 18.34, -64.90, 0.43, "STT", true],

  // South America
  ["AR", "Argentina", "South America", -38.42, -63.62, 0.31, "EZE"],
  ["BO", "Bolivia", "South America", -16.29, -63.59, 0.48, "LPB"],
  ["BR", "Brazil", "South America", -14.24, -51.93, 0.32, "GRU"],
  ["CL", "Chile", "South America", -35.68, -71.54, 0.35, "SCL"],
  ["CO", "Colombia", "South America", 4.57, -74.30, 0.35, "BOG"],
  ["EC", "Ecuador", "South America", -1.83, -78.18, 0.43, "UIO"],
  ["GY", "Guyana", "South America", 4.86, -58.93, 0.61, "GEO"],
  ["PY", "Paraguay", "South America", -23.44, -58.44, 0.36, "ASU"],
  ["PE", "Peru", "South America", -9.19, -75.02, 0.35, "LIM"],
  ["SR", "Suriname", "South America", 3.92, -56.03, 0.63, "PBM"],
  ["UY", "Uruguay", "South America", -32.52, -55.77, 0.39, "MVD"],
  ["VE", "Venezuela", "South America", 6.42, -66.59, 0.60, "CCS"],

  // Africa
  ["DZ", "Algeria", "Africa", 28.03, 1.66, 0.42, "ALG"],
  ["AO", "Angola", "Africa", -11.20, 17.87, 0.64, "LAD"],
  ["BJ", "Benin", "Africa", 9.31, 2.32, 0.60, "COO"],
  ["BW", "Botswana", "Africa", -22.33, 24.68, 0.45, "GBE"],
  ["BF", "Burkina Faso", "Africa", 12.24, -1.56, 0.68, "OUA"],
  ["BI", "Burundi", "Africa", -3.37, 29.92, 0.62, "BJM"],
  ["CV", "Cabo Verde", "Africa", 16.54, -23.04, 0.52, "SID"],
  ["CM", "Cameroon", "Africa", 7.37, 12.35, 0.50, "DLA"],
  ["CF", "Central African Republic", "Africa", 6.61, 20.94, 0.74, "BGF"],
  ["TD", "Chad", "Africa", 15.45, 18.73, 0.72, "NDJ"],
  ["KM", "Comoros", "Africa", -11.65, 43.33, 0.78, "HAH"],
  ["CG", "Republic of the Congo", "Africa", -0.23, 15.83, 0.67, "BZV"],
  ["CD", "DR Congo", "Africa", -4.04, 21.76, 0.61, "FIH"],
  ["CI", "Côte d'Ivoire", "Africa", 7.54, -5.55, 0.43, "ABJ"],
  ["DJ", "Djibouti", "Africa", 11.83, 42.59, 0.74, "JIB"],
  ["EG", "Egypt", "Africa", 26.82, 30.80, 0.26, "CAI"],
  ["GQ", "Equatorial Guinea", "Africa", 1.65, 10.27, 0.76, "SSG"],
  ["ER", "Eritrea", "Africa", 15.18, 39.78, 0.70, "ASM"],
  ["SZ", "Eswatini", "Africa", -26.52, 31.47, 0.48, "SHO"],
  ["ET", "Ethiopia", "Africa", 9.15, 40.49, 0.52, "ADD"],
  ["GA", "Gabon", "Africa", -0.80, 11.61, 0.63, "LBV"],
  ["GM", "Gambia", "Africa", 13.44, -15.31, 0.54, "BJL"],
  ["GH", "Ghana", "Africa", 7.95, -1.02, 0.48, "ACC"],
  ["GN", "Guinea", "Africa", 9.95, -9.70, 0.71, "CKY"],
  ["GW", "Guinea-Bissau", "Africa", 11.80, -15.18, 0.76, "OXB"],
  ["KE", "Kenya", "Africa", -0.02, 37.91, 0.44, "NBO"],
  ["LS", "Lesotho", "Africa", -29.61, 28.23, 0.48, "MSU"],
  ["LR", "Liberia", "Africa", 6.43, -9.43, 0.74, "ROB"],
  ["LY", "Libya", "Africa", 26.34, 17.23, 0.84, "TIP"],
  ["MG", "Madagascar", "Africa", -18.77, 46.87, 0.58, "TNR"],
  ["MW", "Malawi", "Africa", -13.25, 34.30, 0.51, "LLW"],
  ["ML", "Mali", "Africa", 17.57, -4.00, 0.65, "BKO"],
  ["MR", "Mauritania", "Africa", 21.01, -10.94, 0.79, "NKC"],
  ["MU", "Mauritius", "Africa", -20.35, 57.55, 0.46, "MRU"],
  ["MA", "Morocco", "Africa", 31.79, -7.09, 0.25, "CMN"],
  ["MZ", "Mozambique", "Africa", -18.67, 35.53, 0.44, "MPM"],
  ["NA", "Namibia", "Africa", -22.96, 18.49, 0.45, "WDH"],
  ["NE", "Niger", "Africa", 17.61, 8.08, 0.66, "NIM"],
  ["NG", "Nigeria", "Africa", 9.08, 8.68, 0.34, "LOS"],
  ["RW", "Rwanda", "Africa", -1.94, 29.87, 0.46, "KGL"],
  ["ST", "São Tomé and Príncipe", "Africa", 0.19, 6.61, 0.80, "TMS"],
  ["SN", "Senegal", "Africa", 14.50, -14.45, 0.46, "DSS"],
  ["SC", "Seychelles", "Africa", -4.68, 55.49, 0.57, "SEZ"],
  ["SL", "Sierra Leone", "Africa", 8.46, -11.78, 0.72, "FNA"],
  ["SO", "Somalia", "Africa", 5.15, 46.20, 0.90, "MGQ"],
  ["ZA", "South Africa", "Africa", -30.56, 22.94, 0.24, "JNB"],
  ["SS", "South Sudan", "Africa", 6.88, 31.31, 0.86, "JUB"],
  ["SD", "Sudan", "Africa", 12.86, 30.22, 0.52, "KRT"],
  ["TZ", "Tanzania", "Africa", -6.37, 34.89, 0.46, "DAR"],
  ["TG", "Togo", "Africa", 8.62, 0.82, 0.52, "LFW"],
  ["TN", "Tunisia", "Africa", 33.89, 9.54, 0.29, "TUN"],
  ["UG", "Uganda", "Africa", 1.37, 32.29, 0.46, "EBB"],
  ["ZM", "Zambia", "Africa", -13.13, 27.85, 0.47, "LUN"],
  ["ZW", "Zimbabwe", "Africa", -19.02, 29.15, 0.42, "HRE"],

  // Oceania
  ["AU", "Australia", "Oceania", -25.27, 133.78, 0.29, "SYD"],
  ["FJ", "Fiji", "Oceania", -17.71, 178.07, 0.50, "NAN"],
  ["KI", "Kiribati", "Oceania", -3.37, -168.73, 0.91, "TRW"],
  ["MH", "Marshall Islands", "Oceania", 7.13, 171.18, 0.94, "MAJ"],
  ["FM", "Micronesia", "Oceania", 7.43, 150.55, 0.85, "PNI"],
  ["NR", "Nauru", "Oceania", -0.52, 166.93, 0.96, "INU"],
  ["NZ", "New Zealand", "Oceania", -40.90, 174.89, 0.37, "AKL"],
  ["PW", "Palau", "Oceania", 7.51, 134.58, 0.71, "ROR"],
  ["PG", "Papua New Guinea", "Oceania", -6.31, 143.96, 0.65, "POM"],
  ["WS", "Samoa", "Oceania", -13.76, -172.10, 0.65, "APW"],
  ["SB", "Solomon Islands", "Oceania", -9.65, 160.16, 0.81, "HIR"],
  ["TO", "Tonga", "Oceania", -21.18, -175.20, 0.71, "TBU"],
  ["TV", "Tuvalu", "Oceania", -7.11, 177.65, 1.00, "FUN"],
  ["VU", "Vanuatu", "Oceania", -15.38, 166.96, 0.62, "VLI"],
  // Territories in Oceania & Antarctica
  ["PF", "French Polynesia", "Oceania", -17.68, -149.41, 0.60, "PPT", true],
  ["GU", "Guam", "Oceania", 13.44, 144.79, 0.45, "GUM", true],
  ["NC", "New Caledonia", "Oceania", -20.90, 165.62, 0.56, "NOU", true],
  ["AQ", "Antarctica", "Antarctica", -75.25, -0.07, 0.92, "USH", true],
];

export const COUNTRIES: CountryInfo[] = RAW_COUNTRIES.map(
  ([code, name, continent, lat, lng, rarity, defaultPort, isTerritory]) => ({
    code,
    name,
    continent,
    lat,
    lng,
    flag: flagEmoji(code),
    rarity,
    defaultPort: defaultPort ?? code,
    isTerritory: Boolean(isTerritory),
  }),
);

export const COUNTRY_MAP: Record<string, CountryInfo> = Object.fromEntries(
  COUNTRIES.map((c) => [c.code, c]),
);

export const SOVEREIGN_COUNT = COUNTRIES.filter((c) => !c.isTerritory).length;
export const TOTAL_WITH_TERRITORIES = COUNTRIES.length;

export function getCountryByCode(code?: string | null): CountryInfo | undefined {
  if (!code) return undefined;
  return COUNTRY_MAP[code.toUpperCase()];
}

export function getRarityTier(rarity: number): RarityTier {
  if (rarity >= 0.85) return "Legendary";
  if (rarity >= 0.60) return "Rare";
  if (rarity >= 0.33) return "Uncommon";
  return "Common";
}

export function getCountriesPool(includeTerritories: boolean): CountryInfo[] {
  return includeTerritories
    ? COUNTRIES
    : COUNTRIES.filter((c) => !c.isTerritory);
}

export const ALL_CONTINENTS: Continent[] = [
  "Asia",
  "Europe",
  "North America",
  "South America",
  "Africa",
  "Oceania",
  "Antarctica",
];
