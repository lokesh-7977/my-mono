import type { LocationAncestor, NearbyLocation } from "../location/location.types";
import type { TrekDifficulty } from "../trek/trek.types";

// Mirrors PublicPackageDetail in apps/api/src/types/package.ts. Dates arrive
// as ISO strings over JSON.

export interface PackageSchedule {
  id: string;
  startDate: string;
  endDate: string;
  bookingStartDate: string | null;
  bookingEndDate: string | null;
  price: number | null;
  adultPrice: number | null;
  childPrice: number | null;
  currency: string;
  minParticipants: number;
  maxParticipants: number;
  availableSeats: number;
  cancellationPolicy: string | null;
}

export interface PackageItineraryDay {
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
}



export interface PackageTrekInfo {
  name: string;
  overview: string | null;
  howToReach: { mode: string; description: string }[];
  fitnessInfo: string | null;
  safetyInfo: string | null;
  permitInfo: string | null;
  sustainabilityInfo: string | null;
  bestSeason: string | null;
  beginnerFriendly: boolean;
  maxAltitude: number | null;
}

/** A resolved package badge, e.g. { key: "route", label: "Standard Route", source: "derived" }. */
export interface PackageTag {
  key: string;
  label: string;
  source: string;
}

export interface PackageDetail {
  /** Who can join. Child ages in years, both included; set only with ADULTS_AND_CHILDREN. */
  participants: "ADULTS_ONLY" | "ADULTS_AND_CHILDREN" | "ALL_AGES";
  minChildAge: number | null;
  maxChildAge: number | null;
  /** Resolved badges, ordered platform > computed > vendor > derived, capped at 8. */
  tags: PackageTag[];
  id: string;
  title: string | null;
  description: string | null;
  galleryImages: string[];
  location: { id: string; name: string } | null;
  /** Location chain, top level first, the location itself last. Any length, including 0. */
  locationAncestors: LocationAncestor[];
  /** Other logged locations near this one, closest first. */
  nearbyLocations: NearbyLocation[];
  difficulty: TrekDifficulty | null;
  durationDays: number | null;
  /** Single-day packages: shown instead of days. */
  durationHours: number | null;
  distanceKm: number | null;
  /** Vendor-entered stat cards (km and free-text time); null when not entered. */
  ascentDistanceKm: number | null;
  ascentTime: string | null;
  descentDistanceKm: number | null;
  descentTime: string | null;
  trekLeader: {
    id: string;
    name: string | null;
    avatarUrl: string | null;
    /** Public host page id (/host/{hostId}); null when the leader has no public page. */
    hostId: string | null;
    /** Approved certifications and awarded badges; empty when none. */
    badges: string[];
    /** Only when the vendor profile is approved. */
    experienceYears: number | null;
    /** Guide's own overview; only when the vendor profile is approved. */
    bio: string | null;
    /** Average over every review of the guide's published packages. */
    rating: number | null;
    reviewCount: number;
    /** Best recent review comment, or null. */
    quote: string | null;
  };
  itineraryDays: PackageItineraryDay[];
  inclusions: string[];
  exclusions: string[];
  /** Vendor-written, up to 6; empty when not written (section hidden). */
  highlights: string[];
  packingList: string[];
  fitnessAndExperienceRequirement: string | null;
  meetingPoint: string | null;
  instructions: string | null;
  trekInfo: PackageTrekInfo;
  startingPrice: number | null;
  currency: string | null;
  schedules: PackageSchedule[];
}

/** POST /api/package/{packageId}/enquiries. Optional fields are omitted when empty. */
export interface PackageEnquiryInput {
  packageId: string;
  firstName: string;
  email: string;
  phone: string;
  message?: string;
  /** YYYY-MM-DD, free choice; not tied to a departure. */
  preferredDate?: string;
  /** 1-50 */
  groupSize?: number;
}

export interface TrekPackageListing {
 packages: { id: string; title: string | null; image: string | null; durationDays: number | null; distanceKm: number | null; maxAltitudeFt: number | null; startingPrice: number | null; rating: number | null; guide: { name: string | null; avatarUrl: string | null }; tags: PackageTag[] }[];
 total: number; page: number; limit: number; hasNextPage: boolean;
}

/** One open departure, as returned by GET /api/package/upcoming-departures. */
export interface UpcomingDeparture {
  scheduleId: string;
  packageId: string;
  packageTitle: string | null;
  masterTrekId: string;
  masterTrek: { id: string; slug: string; name: string };
  /** Package title, falling back to the master trek's name. */
  title: string;
  image: string | null;
  location: { id: string; name: string } | null;
  difficulty: TrekDifficulty | null;
  durationDays: number | null;
  /** The package's own, else the trek's. */
  distanceKm: number | null;
  /** Metres, the trek's. */
  maxAltitude: number | null;
  /** Package average; null until it has reviews. */
  rating: number | null;
  /** ISO date */
  startDate: string;
  /** ISO date */
  endDate: string;
  price: number | null;
  adultPrice: number | null;
  childPrice: number | null;
  currency: string;
  availableSeats: number;
  maxParticipants: number;
  /** hostId is set only for approved vendors, who have a public page. */
  trekLeader: { id: string; hostId: string | null; name: string | null; avatarUrl: string | null };
}

/** The fields a departure row displays (components/shared/departures). */
export type DepartureSummary = Pick<
  UpcomingDeparture,
  "scheduleId" | "packageId" | "masterTrekId" | "title" | "image" | "difficulty" | "durationDays" | "startDate" | "endDate" | "price" | "availableSeats"
>;
