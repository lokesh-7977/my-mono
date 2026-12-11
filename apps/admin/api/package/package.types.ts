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
  status: PackageStatus;
}
