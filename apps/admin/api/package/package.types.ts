import type { Difficulty } from "../master-trek/master-trek.types";

export type PackageStatus = "DRAFT" | "PUBLISHED" | "INACTIVE" | "ARCHIVED";

/**
 * GET /api/package/creation-contexts: who the vendor can create a package as (themselves, or
 * a team they belong to) and the hardest trek each may offer.
 */
export type PackageCreationContext =
  | { type: "INDIVIDUAL"; teamId: null; name: string | null; logoUrl: string | null; vendorType: string; maxDifficulty: Difficulty }
  | { type: "TEAM"; teamId: string; name: string; logoUrl: string | null; highestVendorType: string; maxDifficulty: Difficulty };

/** Body of PATCH /api/package/{id}/basics (any subset). */
export interface UpdatePackageBasicsInput {
  title?: string;
  description?: string;
  locationId?: string;
  difficulty?: Difficulty;
  durationDays?: number;
  distanceKm?: number;
  /** Uploaded image URLs (purpose PACKAGE_GALLERY). */
  galleryImages?: string[];
}

/** A package as POST /api/package and PATCH /basics return it. */
export interface PackageDraft {
  id: string;
  masterTrekId: string;
  title: string | null;
  description: string | null;
  locationId: string | null;
  location?: { id: string; name: string; type: string } | null;
  difficulty: Difficulty | null;
  durationDays: number | null;
  distanceKm: number | null;
  galleryImages?: string[];
  /** Set by PATCH /inclusions (absent until then in this visit). */
  inclusions?: string[];
  exclusions?: string[];
  packingList?: string[];
  highlights?: string[];
  fitnessAndExperienceRequirement?: string | null;
  status: PackageStatus;
}

/** Body of PATCH /api/package/{id}/inclusions (any subset; arrays replace the stored lists). */
export interface UpdatePackageInclusionsInput {
  inclusions?: string[];
  exclusions?: string[];
  packingList?: string[];
  highlights?: string[];
  fitnessAndExperienceRequirement?: string;
}

/** One of the master trek's routes (GET /api/package/{id}/routes): a template the vendor can start from. */
export interface PackageRoute {
  id: string;
  name: string;
  description: string | null;
  distanceKm: number | null;
  startPoint: string | null;
  endPoint: string | null;
  isDefault: boolean;
  isPopular: boolean;
}

/** A day as the API sends and takes it. Altitude in metres. */
export interface ItineraryDayInput {
  dayNumber: number;
  title: string;
  description: string;
  startLocation: string;
  endLocation: string;
  distanceKm: number;
  duration: string;
  altitude: number;
  imageUrls: string[];
}

/** A day of a route template, or of the package (with its id). */
export interface ItineraryDay {
  id?: string;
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

/** GET /api/package/{id}/itinerary/{routeId}: the route's template days. */
export interface RouteTemplate {
  routeId: string;
  routeName: string;
  days: ItineraryDay[];
}

/** The package's saved itinerary: the template it started from (if any) and its days, by day number. */
export interface PackageItinerary {
  routeId: string | null;
  days: Array<ItineraryDay & { id: string }>;
}
