import catalog from "./airports.generated.json";
import type { JourneyLeg } from "./types";

export interface AirportInfo {
  iata: string;
  icao: string;
  name?: string;
  city: string;
  countryCode: string;
  lat: number;
  lng: number;
}

type RawAirport = [
  iata: string,
  icao: string,
  name: string,
  city: string,
  countryCode: string,
  lat: number,
  lng: number,
];

const AIRPORT_OVERRIDES: RawAirport[] = [
  // India & South Asia
  ["BOM", "VABB", "Chhatrapati Shivaji Maharaj", "Mumbai", "IN", 19.0896, 72.8656],
  ["DEL", "VIDP", "Indira Gandhi International", "New Delhi", "IN", 28.5562, 77.1000],
  ["BLR", "VOBL", "Kempegowda International", "Bengaluru", "IN", 13.1986, 77.7066],
  ["HYD", "VOHS", "Rajiv Gandhi International", "Hyderabad", "IN", 17.2403, 78.4294],
  ["MAA", "VOMM", "Chennai International", "Chennai", "IN", 12.9941, 80.1709],
  ["CCU", "VECC", "Netaji Subhas Chandra Bose", "Kolkata", "IN", 22.6547, 88.4467],
  ["COK", "VOCI", "Cochin International", "Kochi", "IN", 10.1520, 76.4019],
  ["GOI", "VOGO", "Dabolim", "Goa", "IN", 15.3808, 73.8314],
  ["KTM", "VNKT", "Tribhuvan International", "Kathmandu", "NP", 27.6966, 85.3591],
  ["CMB", "VCBI", "Bandaranaike International", "Colombo", "LK", 7.1808, 79.8841],
  ["MLE", "VRMM", "Velana International", "Malé", "MV", 4.1918, 73.5291],
  ["PBH", "VQPR", "Paro International", "Paro", "BT", 27.4032, 89.4246],
  ["DAC", "VGHS", "Hazrat Shahjalal", "Dhaka", "BD", 23.8433, 90.3978],
  ["ISB", "OPIS", "Islamabad International", "Islamabad", "PK", 33.5605, 72.8526],

  // Middle East
  ["DXB", "OMDB", "Dubai International", "Dubai", "AE", 25.2532, 55.3657],
  ["AUH", "OMAA", "Zayed International", "Abu Dhabi", "AE", 24.4330, 54.6511],
  ["DOH", "OTHH", "Hamad International", "Doha", "QA", 25.2731, 51.6081],
  ["MCT", "OOMS", "Muscat International", "Muscat", "OM", 23.5933, 58.2844],
  ["RUH", "OERK", "King Khalid International", "Riyadh", "SA", 24.9576, 46.6988],
  ["JED", "OEJN", "King Abdulaziz International", "Jeddah", "SA", 21.6796, 39.1565],
  ["AMM", "OJAI", "Queen Alia International", "Amman", "JO", 31.7226, 35.9932],
  ["TLV", "LLBG", "Ben Gurion", "Tel Aviv", "IL", 32.0114, 34.8867],
  ["BAH", "OBBI", "Bahrain International", "Manama", "BH", 26.2708, 50.6336],
  ["KWI", "OKBK", "Kuwait International", "Kuwait City", "KW", 29.2266, 47.9689],

  // East & Southeast Asia
  ["NRT", "RJAA", "Narita International", "Tokyo", "JP", 35.7720, 140.3929],
  ["HND", "RJTT", "Tokyo Haneda", "Tokyo", "JP", 35.5494, 139.7798],
  ["KIX", "RJBB", "Kansai International", "Osaka", "JP", 34.4347, 135.2441],
  ["CTS", "RJCC", "New Chitose", "Sapporo", "JP", 42.7752, 141.6923],
  ["ICN", "RKSI", "Incheon International", "Seoul", "KR", 37.4602, 126.4407],
  ["GMP", "RKSS", "Gimpo International", "Seoul", "KR", 37.5583, 126.7906],
  ["SIN", "WSSS", "Singapore Changi", "Singapore", "SG", 1.3644, 103.9915],
  ["BKK", "VTBS", "Suvarnabhumi", "Bangkok", "TH", 13.6900, 100.7501],
  ["DMK", "VTBD", "Don Mueang", "Bangkok", "TH", 13.9126, 100.6067],
  ["HKT", "VTSP", "Phuket International", "Phuket", "TH", 8.1132, 98.3169],
  ["KUL", "WMKK", "Kuala Lumpur International", "Kuala Lumpur", "MY", 2.7456, 101.7099],
  ["DPS", "WADD", "Ngurah Rai International", "Bali", "ID", -8.7482, 115.1672],
  ["CGK", "WIII", "Soekarno-Hatta", "Jakarta", "ID", -6.1256, 106.6559],
  ["SGN", "VVTS", "Tan Son Nhat", "Ho Chi Minh City", "VN", 10.8188, 106.6519],
  ["HAN", "VVNB", "Noi Bai International", "Hanoi", "VN", 21.2212, 105.8072],
  ["HKG", "VHHH", "Hong Kong International", "Hong Kong", "HK", 22.3080, 113.9185],
  ["TPE", "RCTP", "Taiwan Taoyuan", "Taipei", "TW", 25.0777, 121.2328],
  ["PEK", "ZBAA", "Beijing Capital", "Beijing", "CN", 40.0799, 116.6031],
  ["PVG", "ZSPD", "Shanghai Pudong", "Shanghai", "CN", 31.1443, 121.8083],
  ["CAN", "ZGGG", "Guangzhou Baiyun", "Guangzhou", "CN", 23.3924, 113.2988],
  ["MNL", "RPLL", "Ninoy Aquino", "Manila", "PH", 14.5086, 121.0194],
  ["PNH", "VDPP", "Phnom Penh International", "Phnom Penh", "KH", 11.5466, 104.8441],
  ["REP", "VDSR", "Siem Reap-Angkor", "Siem Reap", "KH", 13.4107, 103.8128],
  ["ALA", "UAAA", "Almaty International", "Almaty", "KZ", 43.3521, 77.0405],
  ["TAS", "UTTT", "Tashkent International", "Tashkent", "UZ", 41.2579, 69.2812],
  ["TBS", "UGTB", "Tbilisi International", "Tbilisi", "GE", 41.6692, 44.9547],

  // Europe
  ["LHR", "EGLL", "London Heathrow", "London", "GB", 51.4700, -0.4543],
  ["LGW", "EGKK", "London Gatwick", "London", "GB", 51.1537, -0.1821],
  ["STN", "EGSS", "London Stansted", "London", "GB", 51.8850, 0.2350],
  ["EDI", "EGPH", "Edinburgh", "Edinburgh", "GB", 55.9500, -3.3725],
  ["MAN", "EGCC", "Manchester", "Manchester", "GB", 53.3537, -2.2750],
  ["CDG", "LFPG", "Paris Charles de Gaulle", "Paris", "FR", 49.0097, 2.5479],
  ["ORY", "LFPO", "Paris Orly", "Paris", "FR", 48.7233, 2.3794],
  ["NCE", "LFMN", "Nice Côte d'Azur", "Nice", "FR", 43.6584, 7.2159],
  ["AMS", "EHAM", "Amsterdam Schiphol", "Amsterdam", "NL", 52.3105, 4.7683],
  ["FRA", "EDDF", "Frankfurt am Main", "Frankfurt", "DE", 50.0379, 8.5622],
  ["MUC", "EDDM", "Munich", "Munich", "DE", 48.3537, 11.7750],
  ["BER", "EDDB", "Berlin Brandenburg", "Berlin", "DE", 52.3667, 13.5033],
  ["ZRH", "LSZH", "Zurich", "Zurich", "CH", 47.4647, 8.5492],
  ["GVA", "LSGG", "Geneva", "Geneva", "CH", 46.2381, 6.1089],
  ["VIE", "LOWW", "Vienna International", "Vienna", "AT", 48.1103, 16.5697],
  ["MAD", "LEMD", "Adolfo Suárez Madrid-Barajas", "Madrid", "ES", 40.4983, -3.5676],
  ["BCN", "LEBL", "Barcelona-El Prat", "Barcelona", "ES", 41.2974, 2.0833],
  ["LIS", "LPPT", "Humberto Delgado", "Lisbon", "PT", 38.7813, -9.1359],
  ["OPO", "LPPR", "Francisco Sá Carneiro", "Porto", "PT", 41.2481, -8.6814],
  ["FCO", "LIRF", "Leonardo da Vinci-Fiumicino", "Rome", "IT", 41.8003, 12.2389],
  ["MXP", "LIMC", "Milan Malpensa", "Milan", "IT", 45.6306, 8.7281],
  ["VCE", "LIPZ", "Venice Marco Polo", "Venice", "IT", 45.5053, 12.3519],
  ["ATH", "LGAV", "Athens International", "Athens", "GR", 37.9364, 23.9445],
  ["IST", "LTFM", "Istanbul Airport", "Istanbul", "TR", 41.2753, 28.7519],
  ["SAW", "LTFJ", "Sabiha Gökçen", "Istanbul", "TR", 40.8986, 29.3092],
  ["KEF", "BIKF", "Keflavík International", "Reykjavik", "IS", 63.9850, -22.6056],
  ["OSL", "ENGM", "Oslo Gardermoen", "Oslo", "NO", 60.1976, 11.1004],
  ["TOS", "ENTC", "Tromsø", "Tromsø", "NO", 69.6833, 18.9189],
  ["ARN", "ESSA", "Stockholm Arlanda", "Stockholm", "SE", 59.6519, 17.9186],
  ["CPH", "EKCH", "Copenhagen", "Copenhagen", "DK", 55.6180, 12.6560],
  ["HEL", "EFHK", "Helsinki-Vantaa", "Helsinki", "FI", 60.3172, 24.9633],
  ["DUB", "EIDW", "Dublin", "Dublin", "IE", 53.4213, -6.2701],
  ["BRU", "EBBR", "Brussels", "Brussels", "BE", 50.9014, 4.4844],
  ["PRG", "LKPR", "Václav Havel", "Prague", "CZ", 50.1008, 14.2600],
  ["WAW", "EPWA", "Warsaw Chopin", "Warsaw", "PL", 52.1657, 20.9671],
  ["BUD", "LHBP", "Budapest Ferenc Liszt", "Budapest", "HU", 47.4298, 19.2611],
  ["ZAG", "LDZA", "Zagreb", "Zagreb", "HR", 45.7429, 16.0688],
  ["DBV", "LDDU", "Dubrovnik", "Dubrovnik", "HR", 42.5614, 18.2682],

  // North America
  ["JFK", "KJFK", "John F. Kennedy International", "New York", "US", 40.6413, -73.7781],
  ["EWR", "KEWR", "Newark Liberty", "Newark", "US", 40.6895, -74.1745],
  ["LGA", "KLGA", "LaGuardia", "New York", "US", 40.7769, -73.8740],
  ["SFO", "KSFO", "San Francisco International", "San Francisco", "US", 37.6213, -122.3790],
  ["LAX", "KLAX", "Los Angeles International", "Los Angeles", "US", 33.9416, -118.4085],
  ["ORD", "KORD", "O'Hare International", "Chicago", "US", 41.9742, -87.9073],
  ["ATL", "KATL", "Hartsfield-Jackson", "Atlanta", "US", 33.6407, -84.4277],
  ["DFW", "KDFW", "Dallas/Fort Worth", "Dallas", "US", 32.8998, -97.0403],
  ["SEA", "KSEA", "Seattle-Tacoma", "Seattle", "US", 47.4502, -122.3088],
  ["BOS", "KBOS", "Logan International", "Boston", "US", 42.3656, -71.0096],
  ["MIA", "KMIA", "Miami International", "Miami", "US", 25.7959, -80.2870],
  ["IAD", "KIAD", "Washington Dulles", "Washington D.C.", "US", 38.9531, -77.4565],
  ["DEN", "KDEN", "Denver International", "Denver", "US", 39.8561, -104.6737],
  ["HNL", "PHNL", "Daniel K. Inouye", "Honolulu", "US", 21.3245, -157.9251],
  ["YYZ", "CYYZ", "Toronto Pearson", "Toronto", "CA", 43.6777, -79.6248],
  ["YVR", "CYVR", "Vancouver International", "Vancouver", "CA", 49.1967, -123.1815],
  ["YUL", "CYUL", "Montréal-Trudeau", "Montreal", "CA", 45.4706, -73.7408],
  ["MEX", "MMMX", "Mexico City International", "Mexico City", "MX", 19.4363, -99.0721],
  ["CUN", "MMUN", "Cancún International", "Cancún", "MX", 21.0365, -86.8771],
  ["SJO", "MROC", "Juan Santamaría", "San José", "CR", 9.9939, -84.2088],
  ["PTY", "MPTO", "Tocumen International", "Panama City", "PA", 9.0714, -79.3835],

  // South America
  ["GRU", "SBGR", "São Paulo/Guarulhos", "São Paulo", "BR", -23.4356, -46.4731],
  ["GIG", "SBGL", "Rio de Janeiro/Galeão", "Rio de Janeiro", "BR", -22.8099, -43.2506],
  ["EZE", "SAEZ", "Ministro Pistarini", "Buenos Aires", "AR", -34.8222, -58.5358],
  ["SCL", "SCEL", "Arturo Merino Benítez", "Santiago", "CL", -33.3930, -70.7858],
  ["LIM", "SPJC", "Jorge Chávez", "Lima", "PE", -12.0219, -77.1143],
  ["CUZ", "SPZO", "Alejandro Velasco Astete", "Cusco", "PE", -13.5357, -71.9388],
  ["BOG", "SKBO", "El Dorado International", "Bogotá", "CO", 4.7016, -74.1469],
  ["UIO", "SEQM", "Mariscal Sucre", "Quito", "EC", -0.1292, -78.3575],

  // Africa
  ["CMN", "GMMN", "Mohammed V International", "Casablanca", "MA", 33.3675, -7.5898],
  ["RAK", "GMMX", "Marrakesh Menara", "Marrakesh", "MA", 31.6069, -8.0363],
  ["TNG", "GMTT", "Tangier Ibn Battouta", "Tangier", "MA", 35.7269, -5.9169],
  ["CAI", "HECA", "Cairo International", "Cairo", "EG", 30.1219, 31.4056],
  ["NBO", "HKJK", "Jomo Kenyatta International", "Nairobi", "KE", -1.3192, 36.9278],
  ["JNB", "FAOR", "O. R. Tambo International", "Johannesburg", "ZA", -26.1392, 28.2460],
  ["CPT", "FACT", "Cape Town International", "Cape Town", "ZA", -33.9648, 18.6017],
  ["ADD", "HAAB", "Addis Ababa Bole", "Addis Ababa", "ET", 8.9779, 38.7993],
  ["DAR", "HTDA", "Julius Nyerere", "Dar es Salaam", "TZ", -6.8781, 39.2026],
  ["ZNZ", "HTZA", "Abeid Amani Karume", "Zanzibar", "TZ", -6.2220, 39.2249],
  ["KGL", "HRYR", "Kigali International", "Kigali", "RW", -1.9686, 30.1395],
  ["MRU", "FIMP", "Sir Seewoosagur Ramgoolam", "Port Louis", "MU", -20.4302, 57.6836],

  // Oceania
  ["SYD", "YSSY", "Sydney Kingsford Smith", "Sydney", "AU", -33.9399, 151.1753],
  ["MEL", "YMML", "Melbourne Tullamarine", "Melbourne", "AU", -37.6733, 144.8433],
  ["BNE", "YBBN", "Brisbane", "Brisbane", "AU", -27.3842, 153.1175],
  ["PER", "YPPH", "Perth", "Perth", "AU", -31.9403, 115.9672],
  ["AKL", "NZAA", "Auckland", "Auckland", "NZ", -37.0082, 174.7850],
  ["ZQN", "NZQN", "Queenstown", "Queenstown", "NZ", -45.0211, 168.7392],
  ["NAN", "NFFN", "Nadi International", "Nadi", "FJ", -17.7554, 177.4431],
];

type CatalogAirport = [iata: string, icao: string, city: string, countryCode: string, lat: number, lng: number];

const fromRow = ([iata, icao, city, countryCode, lat, lng]: CatalogAirport): AirportInfo =>
  ({ iata, icao, city, countryCode, lat, lng });
const airports = new Map((catalog as CatalogAirport[]).map((row) => [row[0], fromRow(row)]));
for (const [iata, icao, name, city, countryCode, lat, lng] of AIRPORT_OVERRIDES) {
  airports.set(iata, { ...fromRow([iata, icao, city, countryCode, lat, lng]), name });
}

export const AIRPORTS = [...airports.values()];
const BY_ICAO = new Map<string, AirportInfo>();
for (const [iata, icao] of catalog as CatalogAirport[]) {
  if (icao) BY_ICAO.set(icao, airports.get(iata)!);
}
for (const airport of AIRPORTS) {
  if (airport.icao) BY_ICAO.set(airport.icao, airport);
}

export function findAirport(code?: string | null): AirportInfo | undefined {
  if (!code) return undefined;
  const clean = code.trim().toUpperCase();
  return airports.get(clean) ?? BY_ICAO.get(clean);
}

export function recentAirportCodes(legs: readonly JourneyLeg[]): string[] {
  const recentAirports = new Set<string>();
  const recentLegs = [...legs]
    .filter((leg) => !leg.isHidden && leg.mode === "flight")
    .sort((a, b) => b.departureDate.localeCompare(a.departureDate));

  for (const leg of recentLegs) {
    for (const code of [leg.originCode, leg.destinationCode, leg.divertedToCode]) {
      const iata = findAirport(code)?.iata;
      if (iata) recentAirports.add(iata);
    }
  }
  return [...recentAirports];
}

export function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  const clamped = Math.min(1, Math.max(0, a));
  const c = 2 * Math.atan2(Math.sqrt(clamped), Math.sqrt(1 - clamped));
  return Math.round(R * c);
}

export function computeFlightDistanceKm(
  originCode: string,
  destinationCode: string,
): number {
  const from = findAirport(originCode);
  const to = findAirport(destinationCode);
  if (!from || !to) return 0;
  return haversineKm(from.lat, from.lng, to.lat, to.lng);
}
