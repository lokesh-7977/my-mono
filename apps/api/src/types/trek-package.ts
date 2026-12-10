export type TrekPackagesSort =
  | "bookings_desc"
  | "price_asc"
  | "price_desc"
  | "rating_desc"
  | "newest";

export type TrekPackagesQuery = {
  cursor?: string;
  search?: string;
  difficulty?: string;
  startDate?: Date;
  endDate?: Date;
  minPrice?: number;
  maxPrice?: number;
  minDuration?: number;
  maxDuration?: number;
  minRating?: number;
  /** Vendor or platform tag slugs; a package matches if it has any of them. */
  tag?: string[];
  sort: TrekPackagesSort;
  page: number;
  limit: number;
};

export type TrekPackageCard = {
  id: string;
  title: string | null;
  /** First package image, else the trek cover. */
  image: string | null;
  difficulty: string | null;
  durationDays: number | null;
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
};

export type TrekPackageList = {
  packages: TrekPackageCard[];
  total: number;
  page: number;
  limit: number;
  nextCursor: string | null;
  hasNextPage: boolean;
};
