import type { TrekPackageListing } from "@/api/package/package.types";

export interface PackageCardData {
  id: string;
  /** Package page; omitted when the source has no trek slug to build it. */
  href?: string;
  title: string;
  image: string;
  durationDays: number;
  distanceKm?: number;
  maxAltitudeFt?: number;
  price: number | null;
  tags?: { key: string; label: string }[];
  rating?: number;
  guideName?: string;
  guideAvatarUrl?: string;
  /** Shown under the title where cards mix treks, e.g. the homepage. */
  masterTrekName?: string;
}

const DEFAULT_IMAGE = "/trek-category-bg.png";

/**
 * Package cards for one master trek, from GET /api/package/master-trek/{id}.
 * Used by the trek page carousel and the trek's "all packages" page.
 */
export function toListingPackageCards(
  trek: { slug: string; name: string; durationDays: number },
  packages: TrekPackageListing["packages"],
): PackageCardData[] {
  return packages.map((pkg) => ({
    id: pkg.id,
    href: `/trek/${trek.slug}/${pkg.id}`,
    title: pkg.title ?? trek.name,
    image: pkg.image ?? DEFAULT_IMAGE,
    durationDays: pkg.durationDays ?? trek.durationDays,
    distanceKm: pkg.distanceKm ?? undefined,
    maxAltitudeFt: pkg.maxAltitudeFt ?? undefined,
    price: pkg.startingPrice,
    rating: pkg.rating ?? undefined,
    guideName: pkg.guide.name ?? undefined,
    guideAvatarUrl: pkg.guide.avatarUrl ?? undefined,
    tags: pkg.tags,
  }));
}
