import type { Difficulty } from "../master-trek/master-trek.types";

/**
 * GET /api/package/creation-contexts: who the vendor can create a package as (themselves, or
 * a team they belong to) and the hardest trek each may offer.
 */
export type PackageCreationContext =
  | { type: "INDIVIDUAL"; teamId: null; name: string | null; logoUrl: string | null; vendorType: string; maxDifficulty: Difficulty }
  | { type: "TEAM"; teamId: string; name: string; logoUrl: string | null; highestVendorType: string; maxDifficulty: Difficulty };
