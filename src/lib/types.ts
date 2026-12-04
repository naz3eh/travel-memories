export type Continent =
  | "Africa"
  | "Antarctica"
  | "Asia"
  | "Europe"
  | "North America"
  | "Oceania"
  | "South America";

export type RarityTier = "Common" | "Uncommon" | "Rare" | "Legendary";

export interface CountryInfo {
  code: string; // ISO 3166-1 alpha-2
  name: string;
  continent: Continent;
  lat: number;
  lng: number;
  flag: string;
  rarity: number; // 0..1 frozen World Bank ST.INT.ARVL 2019 (rarity_2019_v1)
  isTerritory?: boolean;
  defaultPort?: string;
}

export type CoverColor = "navy" | "coral" | "sand";
export type ProfileVisibility = "public" | "unlisted" | "private";
export type AlbumViewMode = "passport" | "grid";
export type ThemeMode = "day" | "night";

export type JourneyMode =
  | "flight"
  | "train"
  | "sleeper_train"
  | "bus"
  | "ferry"
  | "drive"
  | "motorbike"
  | "cycle"
  | "hike"
  | "other";

export type SeatType = "window" | "aisle" | "middle";
export type CabinClass =
  | "economy"
  | "premium_economy"
  | "business"
  | "first"
  | "private";
export type FlightReason = "leisure" | "business" | "crew" | "other";
export type LegSource = "manual" | "flighty" | "openflights" | "myfr24";

export interface Profile {
  id: string;
  username: string;
  /** Legacy names stay unchanged without explicit generated provenance. */
  usernameSource?: "email_alias" | "chosen" | "auto_v1" | "legacy_unknown";
  displayName: string;
  /** Google profile photo URL, stored server-side from the verified account; null when the owner chose the mascot. */
  avatarUrl?: string;
  /** Owner's avatar choice; the photo is only stored and shown while this is "google". */
  avatarSource?: "google" | "mascot";
  homeCountryCode: string;
  bio: string;
  coverColor: CoverColor;
  visibility: ProfileVisibility;
  countTerritories: boolean;
  hideExactDates: boolean;
  leaderboardOptIn?: boolean;
  leaderboardConsentVersion?: number;
  preferredAlbumView: AlbumViewMode;
  themeMode: ThemeMode;
  isDemo?: boolean;
  shareCardRevision?: string;
  shareCardDataVersion?: string;
}

export interface VisitedCountry {
  countryCode: string;
  visitYear?: number;
  status: "visited" | "transit";
  isHidden?: boolean;
}

export interface Stamp {
  id: string;
  countryCode: string;
  kind: "real" | "generated";
  direction: "entry" | "exit" | "both";
  portOfEntry: string;
  stampedDate?: string; // YYYY-MM-DD
  yearOnly?: number;
  redactedImageUrl?: string;
  templateId?: string;
  inkColor?: string;
  inkVerified?: boolean;
  isHidden?: boolean;
  notes?: string;
  isReferenceSample?: boolean;
}

export interface Memory {
  id: string;
  serialNumber: number;
  title: string;
  placeName: string;
  countryCode: string;
  visitedDate?: string; // YYYY-MM-DD
  note: string;
  photoUrl?: string;
  isHidden?: boolean;
}

export interface JourneyLeg {
  id: string;
  journeyId?: string;
  mode: JourneyMode;
  originCode: string;
  originName?: string;
  originCountryCode?: string;
  originLat?: number;
  originLng?: number;
  destinationCode: string;
  destinationName?: string;
  destinationCountryCode?: string;
  destinationLat?: number;
  destinationLng?: number;
  divertedToCode?: string;
  carrierCode?: string;
  carrierName?: string;
  serviceNumber?: string;
  equipment?: string;
  registration?: string;
  distanceKm: number;
  durationMin?: number;
  departureDate: string; // YYYY-MM-DD
  departureTime?: string;
  scheduledDepartureTime?: string;
  arrivalDate?: string; // YYYY-MM-DD in the arrival airport's local time
  arrivalTime?: string;
  seat?: string;
  seatType?: SeatType;
  cabinClass?: CabinClass;
  reason?: FlightReason;
  notes?: string;
  externalId?: string;
  source: LegSource;
  isHidden?: boolean;
}

export interface LandBorder {
  id: string;
  countryA: string;
  countryB: string;
  crossedDate?: string;
  crossingName?: string;
  isHidden?: boolean;
}

export interface TravellerPassportData {
  /** Read-only public ranking inputs: date groups and years, never exact dates. */
  scoreContext?: {
    countedMemories: number;
    memoryYears: Record<string, number>;
    memoryDaysByYear: Record<string, number>;
    borderYears: Record<string, number>;
  };
  profile: Profile;
  visitedCountries: VisitedCountry[];
  stamps: Stamp[];
  memories: Memory[];
  legs: JourneyLeg[];
  landBorders: LandBorder[];
}

export type CabinTierName =
  | "Economy"
  | "Premium Economy"
  | "Business"
  | "First"
  | "Private Jet"
  | "Orbit";

export interface TravellerClassMeta {
  id: string;
  name: string;
  oneLiner: string;
  rule: string;
  mascotAsset: string;
  mascotDescription: string;
  demoPercent: number;
}

export interface ScoreBreakdown {
  countriesPoints: number;
  continentsPoints: number;
  inkPoints: number;
  flightsPoints: number;
  bordersPoints: number;
  memoriesPoints: number;
  total: number;
  tier: CabinTierName;
  nextTier: CabinTierName | null;
  pointsToNextTier: number;
  visitedCount: number;
  worldPercent: number;
  continentsCount: number;
  continentBreakdown: Record<Continent, number>;
  stampedCountriesCount: number;
  verifiedStampedCountriesCount: number;
  totalFlightKm: number;
  totalFlights: number;
  uniqueBordersCount: number;
  countedMemoriesCount: number;
  averageRarity: number;
  rarestCountry: CountryInfo | null;
  travellerClass: TravellerClassMeta;
  runnerUpClass: TravellerClassMeta | null;
  classReason: string;
}
