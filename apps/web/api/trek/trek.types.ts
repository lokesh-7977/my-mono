import type { LocationAncestor, NearbyLocation } from "../location/location.types";
export type TrekDifficulty = "EASY" | "MODERATE" | "DIFFICULT" | "PRO";
export type TrekStatus = "DRAFT" | "ACTIVE" | "INACTIVE" | "ARCHIVED";

export interface TrekLocation {
  id: string;
  name: string;
  type: string;
  parentId: string | null;
}

export interface TrekActivity {
  id: string;
  name: string;
  description: string | null;
  iconUrl: string | null;
}

export interface TrekItineraryDay {
  id: string;
  dayNumber: number;
  title: string;
  description: string | null;
  startLocation: string | null;
  endLocation: string | null;
  distanceKm: number | null;
  duration: string | null;
  altitude: number | null;
  imageUrls: string[];
  activities: TrekActivity[];
}

export interface TrekRoute {
  id: string;
  name: string;
  description: string | null;
  distanceKm: number | null;
  difficulty: TrekDifficulty | null;
  elevationGain: number | null;
  ascentTime: string | null;
  descentTime: string | null;
  startPoint: string | null;
  endPoint: string | null;
  isPopular: boolean;
  isDefault: boolean;
  itineraryDays: TrekItineraryDay[];
}

export interface TrekFaq {
  id: string;
  question: string;
  answer: string;
  order: number;
}

export interface TrekPackageSchedule {
  id: string;
  startDate: string;
  endDate: string;
  price: number | null;
  adultPrice: number | null;
  childPrice: number | null;
  currency: string;
  availableSeats: number;
}

// The public trek response embeds each published, public package as a raw row.
// `rating` and `trekLeader` are proposed in
// apps/docs/checklists/done/master-trek/trek-packages-listing-checklist.md; the API does not send them yet.
export interface TrekPackage {
  id: string;
  createdByUserId?: string;
  title: string | null;
  galleryImages: string[];
  durationDays: number | null;
  distanceKm: number | null;
  difficulty: TrekDifficulty | null;
  schedules: TrekPackageSchedule[];
  rating?: number | null;
  trekLeader?: { id: string; name: string | null; avatarUrl: string | null } | null;
}

export interface Trek {
  id: string;
  name: string;
  slug: string;
  shortDescription: string | null;
  description: string;
  tagline: string | null;

  difficulty: TrekDifficulty;
  durationDays: number;
  maxAltitude: number | null;
  distanceKm: number | null;
  distinctRoutes: number;

  location: TrekLocation;
  /** Location chain, top level first, the location itself last. Any length, including 0. */
  locationAncestors: LocationAncestor[];
  /** Other logged locations near this one, closest first. */
  nearbyLocations: NearbyLocation[];
  latitude: number | null;
  longitude: number | null;

  bestSeason: string | null;
  beginnerFriendly: boolean;

  overview: string | null;
  // Proposed in apps/docs/checklists/done/master-trek/trek-summary-checklist.md; not sent by the API yet.
  summary?: string | null;
  highlights?: string[];
  /** Ordered list; array order is display order. */
  howToReach: TransportOption[];
  fitnessInfo: string | null;
  safetyInfo: string | null;
  permitInfo: string | null;
  sustainabilityInfo: string | null;

  coverImageUrl: string | null;
  videoUrl: string | null;
  galleryImages: string[];

  status: TrekStatus;

  activities: TrekActivity[];
  routes: TrekRoute[];
  faqs: TrekFaq[];

  startingPrice: number | null;
  currency: string | null;
  packages: TrekPackage[];
}

export interface PublicTrekCard {
 id: string; slug: string; name: string; coverImageUrl: string | null;
 locationName: string | null; durationDays: number; distanceKm: number | null;
 maxAltitudeFt: number | null; rating: number | null; startingPrice: number | null;
}

/** One way to reach the trek; array order is display order. */
export interface TransportOption {
  mode: string;
  description: string;
}

export type WeatherRiskLevel = "LOW" | "MODERATE" | "HIGH";

export interface MonthlyClimate {
  /** 1-12 */
  month: number;
  avgHighC: number;
  avgLowC: number;
  precipMm: number | null;
}

/** Stored seasonal profile, from 10 years of history. */
export interface TrekClimate {
  idealWindow: string;
  primeWindowNote: string | null;
  snowRisk: WeatherRiskLevel;
  rainRisk: WeatherRiskLevel;
  monthly: MonthlyClimate[];
  computedAt: string;
  sourceYears: number[];
}

export interface TrekCurrentWeather {
  temperatureC: number;
  condition: string;
  fetchedAt: string;
}

/**
 * GET /api/master-trek/public/slug/{slug}/weather. Each half is null on its
 * own: no stored profile yet, or the live provider is unavailable.
 */
export interface TrekWeather {
  climate: TrekClimate | null;
  current: TrekCurrentWeather | null;
}
