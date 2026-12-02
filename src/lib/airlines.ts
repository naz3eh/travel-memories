const AIRLINE_ALIASES: Record<string, string> = {
  AAL: "AA", ACA: "AC", AFR: "AF", AIC: "AI", ANA: "NH", ANZ: "NZ",
  ASA: "AS", BAW: "BA", CPA: "CX", DAL: "DL", DLH: "LH", ETD: "EY",
  EVA: "BR", FIN: "AY", JAL: "JL", KAL: "KE", KLM: "KL", QFA: "QF",
  AUA: "OS", BEL: "SN", IBE: "IB", SAS: "SK", TAP: "TP",
  QTR: "QR", SIA: "SQ", SWA: "WN", SWR: "LX", THY: "TK", UAL: "UA", UAE: "EK",
  "AIR CANADA": "AC", "AIR FRANCE": "AF", "AIR INDIA": "AI",
  "AIR NEW ZEALAND": "NZ", "ALL NIPPON AIRWAYS": "NH", "AMERICAN AIRLINES": "AA",
  "BRITISH AIRWAYS": "BA", "CATHAY PACIFIC": "CX", "DELTA AIR LINES": "DL",
  EMIRATES: "EK", "JAPAN AIRLINES": "JL", LUFTHANSA: "LH", QANTAS: "QF",
  "QATAR AIRWAYS": "QR", "SINGAPORE AIRLINES": "SQ", "TURKISH AIRLINES": "TK",
  "UNITED AIRLINES": "UA", "SWISS INTERNATIONAL AIR LINES": "LX", SWISS: "LX",
  "AUSTRIAN AIRLINES": "OS", "BRUSSELS AIRLINES": "SN", IBERIA: "IB",
  "SCANDINAVIAN AIRLINES": "SK", "TAP AIR PORTUGAL": "TP",
};

const airlineNames = new Map<string, string>();
for (const [alias, code] of Object.entries(AIRLINE_ALIASES)) {
  if (!/^[A-Z0-9]{2,3}$/.test(alias) && alias.length > (airlineNames.get(code)?.length ?? 0)) {
    airlineNames.set(code, alias);
  }
}

export const AIRLINE_OPTIONS = [...airlineNames.entries()]
  .sort((a, b) => a[1].localeCompare(b[1]))
  .map(([value, name]) => ({
    value,
    label: `${name.toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase())} (${value})`,
    keywords: Object.entries(AIRLINE_ALIASES)
      .filter(([, canonical]) => canonical === value)
      .map(([alias]) => alias),
  }));

export function airlineKey(code?: string, name?: string): string {
  const value = code?.trim().toUpperCase() || name?.trim().toUpperCase() || "";
  return AIRLINE_ALIASES[value] ?? value;
}

export function flightDesignator(serviceNumber?: string) {
  const match = serviceNumber?.trim().toUpperCase().match(/^([A-Z]{3}|[A-Z][A-Z0-9]|[0-9][A-Z])?\s*(\d+)([A-Z]?)$/);
  return match ? { carrier: match[1] ?? "", number: `${Number(match[2])}${match[3]}` } : undefined;
}
