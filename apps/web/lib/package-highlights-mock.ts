import type { PackageDetail } from "@/api/package/package.types";

export function getPackageHighlights(pkg: PackageDetail): string[] {
  if (pkg.highlights && pkg.highlights.length > 0) return pkg.highlights;
  return [];
}
