import type { PackageDetail } from "@/api/package/package.types";

export interface GuideProfile {
  badges: string[];
  experienceYears: number | null;
  rating: number | null;
  reviewCount: number | null;
  quote: string | null;
}

export function getGuideProfile(pkg: PackageDetail): GuideProfile | null {
  const leader = pkg.trekLeader;
  const hasRealValues =
    (leader.badges?.length ?? 0) > 0 ||
    leader.experienceYears != null ||
    leader.rating != null ||
    leader.reviewCount != null ||
    leader.quote != null;

  if (hasRealValues) {
    return {
      badges: leader.badges ?? [],
      experienceYears: leader.experienceYears ?? null,
      rating: leader.rating ?? null,
      reviewCount: leader.reviewCount ?? null,
      quote: leader.quote ?? null,
    };
  }

  return null;
}
