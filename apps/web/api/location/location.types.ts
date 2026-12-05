export type LocationType =
  | "COUNTRY"
  | "STATE"
  | "DISTRICT"
  | "SUBDISTRICT"
  | "URBAN_LOCAL_BODY";

/** One step of a location chain, top level first, the location itself last. Any length, including 0. */
export interface LocationAncestor {
  id: string;
  name: string;
  type: LocationType;
  slug: string | null;
}

/** Another logged location near the one being viewed. */
export interface NearbyLocation {
  id: string;
  name: string;
  slug: string | null;
  type: LocationType;
  heroImageUrl: string | null;
  parentName: string | null;
}

/** Same trek card as the featured/popular trek lists. */
export interface LocationPopularTrek {
  id: string;
  name: string;
  slug: string;
  coverImageUrl: string | null;
  locationName: string | null;
  difficulty: string;
  durationDays: number;
  distanceKm: number | null;
  /** Metres. */
  maxAltitude: number | null;
  maxAltitudeFt: number | null;
  /** Lowest price across open, upcoming departures; null when none are open. */
  startingPrice: number | null;
  currency: string | null;
  /** Average review rating, one decimal; null without reviews. */
  rating: number | null;
  reviewCount: number;
  isFeatured: boolean;
}

/**
 * GET /api/location/slug/{slug}. Content fields are null when nobody has
 * written them yet (isCurated: false); the page fills in placeholder copy.
 */
export interface LocationPage {
  id: string;
  slug: string;
  name: string;
  type: LocationType;
  isCurated: boolean;
  tagline: string | null;
  heroImageUrl: string | null;
  overview: string | null;
  backdropTitle: string | null;
  backdrop: string | null;
  highlights: { title: string; description: string }[];
  generalInfo: { label: string; title: string; description: string }[];
  latitude: number | null;
  longitude: number | null;
  ancestors: LocationAncestor[];
  nearbyPlaces: NearbyLocation[];
  popularTreks: LocationPopularTrek[];
  experiences: never[];
}
