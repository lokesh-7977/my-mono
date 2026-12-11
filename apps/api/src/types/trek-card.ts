/** Public trek card used by featured and popular trek lists. */
export type TrekCard = {
  id: string;
  slug: string;
  name: string;
  coverImageUrl: string | null;
  locationName: string | null;
  difficulty: string;
  durationDays: number;
  /** Single-day treks: duration in hours, shown instead of days. */
  durationHours: number | null;
  distanceKm: number | null;
  /** Metres. */
  maxAltitude: number | null;
  maxAltitudeFt: number | null;
  /** Lowest price across open, upcoming schedules of published packages. */
  startingPrice: number | null;
  currency: string | null;
  /** Average review rating across the trek's packages, one decimal; null without reviews. */
  rating: number | null;
  reviewCount: number;
  isFeatured: boolean;
};

export type PopularTrekCard = TrekCard & {
  /** Confirmed + completed bookings in the lookback window, summed across vendors. */
  bookingCount: number;
};
