export type TrekPackagesSort =
  | "bookings_desc"
  | "price_asc"
  | "price_desc"
  | "rating_desc"
  | "newest";

export type TrekPackagesQuery = {
  difficulty?: string;
  startDate?: Date;
  endDate?: Date;
  minPrice?: number;
  maxPrice?: number;
  minDuration?: number;
  maxDuration?: number;
  minRating?: number;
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
};

export type TrekPackageList = {
  packages: TrekPackageCard[];
  total: number;
  page: number;
  limit: number;
  hasNextPage: boolean;
};
