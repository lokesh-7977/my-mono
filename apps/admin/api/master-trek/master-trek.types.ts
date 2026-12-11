export type Difficulty = "EASY" | "MODERATE" | "DIFFICULT" | "PRO";

/** One trek in GET /api/master-trek/vendor (ACTIVE treks only). */
export interface VendorMasterTrek {
  id: string;
  name: string;
  slug: string;
  description: string;
  overview: string | null;
  difficulty: Difficulty;
  durationDays: number;
  /** Metres. */
  maxAltitude: number | null;
  distanceKm: number | null;
  coverImageUrl: string | null;
  locationId: string;
  location: { id: string; name: string; type: string } | null;
}

/** GET /api/master-trek/vendor: a page of active treks, plus how many treks are active and inactive (for the same search). */
export interface VendorMasterTrekPage {
  treks: VendorMasterTrek[];
  nextCursor: string | null;
  hasNextPage: boolean;
  counts: { active: number; inactive: number };
}
