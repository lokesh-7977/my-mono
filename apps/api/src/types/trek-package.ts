import type { Difficulty, ItineraryType } from "@mono/database";
import type { BookingEligibility } from "../services/team-booking-eligibility.service.js";

export type TrekPackagesSort =
  | "bookings_desc"
  | "price_asc"
  | "price_desc"
  | "rating_desc"
  | "newest"
  | "departure_asc";

export type TrekPackagesQuery = {
  childFriendly?: boolean;
  childAge?: number;
  cursor?: string;
  search?: string;
  masterTrekId?: string;
  locationId?: string;
  difficulty?: Difficulty[];
  startDate?: Date;
  endDate?: Date;
  minPrice?: number;
  maxPrice?: number;
  minDuration?: number;
  maxDuration?: number;
  minRating?: number;
  minEcoRating?: number;
  /** Vendor or platform tag slugs; a package matches if it has any of them. */
  tag?: string[];
  sort: TrekPackagesSort;
  page: number;
  limit: number;
};

export type TrekPackageCard = BookingEligibility & {
  id: string;
  slug: string;
  masterTrek: { name: string; slug: string } | null;
  location: { name: string; state: string | null } | null;
  isWishlisted: boolean;
  title: string | null;
  /** First package image, else the trek cover. */
  image: string | null;
  difficulty: string | null;
  durationDays: number | null;
  /** Single-day packages: duration in hours, shown instead of days. */
  durationHours: number | null;
  itineraryType: ItineraryType;
  distanceKm: number | null;
  maxAltitudeFt: number | null;
  startingPrice: number | null;
  currency: string | null;
  rating: number | null;
  reviewCount: number;
  /** Confirmed + completed bookings in the last 90 days. */
  bookingCount: number;
  nextDepartureDate: Date | null;
  guide: { id: string; name: string | null; avatarUrl: string | null };
  /** Resolved badges and labels, at most 3 (package-tagging-checklist.md). */
  tags: import("../services/package-tags.service.js").ResolvedTag[];
  /** 1-5, set by staff; null when not rated. */
  ecoRating: number | null;
};

export type TrekPackageList = {
  packages: TrekPackageCard[];
  total: number;
  page: number;
  limit: number;
  nextCursor: string | null;
  hasNextPage: boolean;
};
