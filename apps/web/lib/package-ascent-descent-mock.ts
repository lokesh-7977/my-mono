import type { PackageDetail } from "@/api/package/package.types";

export interface AscentDescent {
  ascentDistanceKm: number | null;
  ascentTime: string | null;
  descentDistanceKm: number | null;
  descentTime: string | null;
}

export function getAscentDescent(pkg: PackageDetail): AscentDescent | null {
  const hasRealValues =
    pkg.ascentDistanceKm != null ||
    pkg.ascentTime != null ||
    pkg.descentDistanceKm != null ||
    pkg.descentTime != null;

  if (hasRealValues) {
    return {
      ascentDistanceKm: pkg.ascentDistanceKm ?? null,
      ascentTime: pkg.ascentTime ?? null,
      descentDistanceKm: pkg.descentDistanceKm ?? null,
      descentTime: pkg.descentTime ?? null,
    };
  }

  return null;
}
