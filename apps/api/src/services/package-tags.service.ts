/**
 * Package tags: one resolved, ordered list per package.
 * apps/docs/checklists/done/package/package-tagging-checklist.md
 *
 *   platform  admin badges ("Editor's Pick", "Verified")     stored Tag, kind PLATFORM
 *   computed  rules over bookings, reviews, dates, seats       never stored
 *   vendor    vendor-chosen ("Camping", "Snow")              stored Tag, kind VENDOR
 *   derived   facts from existing data (route, days, ...)    never stored
 */
import { POPULAR_MIN_BOOKINGS } from "./booking-stats.service.js";

/** A departure with this many seats or fewer is "limited"; also drives Almost Full. */
export const LIMITED_SEATS_THRESHOLD = 5;
/** "New" for this many days after publishing. */
export const NEW_PACKAGE_DAYS = 30;
export const TOP_RATED_MIN_RATING = 4.5;
export const TOP_RATED_MIN_REVIEWS = 5;
/** Share of eligible packages (3+ bookings in 90 days) that get "Most Popular". */
export const MOST_POPULAR_SHARE = 0.1;
/** Caps decided by the backend so the page and the card agree. */
export const DETAIL_TAG_CAP = 8;
export const CARD_TAG_CAP = 3;

export type ResolvedTag = {
  key: string;
  label: string;
  source: "derived" | "computed" | "vendor" | "platform";
};

export type PackageTagFacts = {
  routeName: string | null;
  childFriendly?: boolean;
  beginnerFriendly: boolean;
  durationDays: number | null;
  /** Single-day treks may say how many hours they take. */
  durationHours?: number | null;
  publishedAt: Date | null;
  /** Seats left on the next open departure; null when there is none. */
  nextDepartureSeats: number | null;
  rating: number | null;
  reviewCount: number;
  isMostPopular: boolean;
  vendorTags: { slug: string; label: string }[];
  platformTags: { slug: string; label: string }[];
};

/** Packages with the most qualifying bookings: top 10% of the eligible ones, at least one. */
export const mostPopularPackageIds = (bookingsByPackage: Map<string, number>): Set<string> => {
  const eligible = [...bookingsByPackage.entries()]
    .filter(([, count]) => count >= POPULAR_MIN_BOOKINGS)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));

  if (!eligible.length) return new Set();

  const take = Math.max(1, Math.ceil(eligible.length * MOST_POPULAR_SHARE));

  return new Set(eligible.slice(0, take).map(([id]) => id));
};

export const resolvePackageTags = (
  facts: PackageTagFacts,
  now: Date = new Date(),
  cap: number = DETAIL_TAG_CAP,
): ResolvedTag[] => {
  const platform: ResolvedTag[] = facts.platformTags.map((tag) => ({
    key: tag.slug,
    label: tag.label,
    source: "platform",
  }));

  const computed: ResolvedTag[] = [];

  if (facts.isMostPopular) {
    computed.push({ key: "most-popular", label: "Most Popular", source: "computed" });
  }

  if (
    facts.rating !== null &&
    facts.rating >= TOP_RATED_MIN_RATING &&
    facts.reviewCount >= TOP_RATED_MIN_REVIEWS
  ) {
    computed.push({ key: "top-rated", label: "Top Rated", source: "computed" });
  }

  if (
    facts.publishedAt &&
    now.getTime() - new Date(facts.publishedAt).getTime() < NEW_PACKAGE_DAYS * 24 * 60 * 60 * 1000
  ) {
    computed.push({ key: "new", label: "New", source: "computed" });
  }

  if (
    facts.nextDepartureSeats !== null &&
    facts.nextDepartureSeats > 0 &&
    facts.nextDepartureSeats <= LIMITED_SEATS_THRESHOLD
  ) {
    computed.push({ key: "almost-full", label: "Almost Full", source: "computed" });
  }

  const vendor: ResolvedTag[] = facts.vendorTags.map((tag) => ({
    key: tag.slug,
    label: tag.label,
    source: "vendor",
  }));

  const derived: ResolvedTag[] = [];

  if (facts.routeName) {
    derived.push({ key: "route", label: facts.routeName, source: "derived" });
  }

  if (facts.beginnerFriendly) {
    derived.push({ key: "beginner-friendly", label: "Beginner Friendly", source: "derived" });
  }

  if (facts.durationDays) {
    const [count, unit] = facts.durationDays === 1 && facts.durationHours
      ? [facts.durationHours, "Hour"]
      : [facts.durationDays, "Day"];
    derived.push({ key: "duration", label: `${count} ${unit}${count === 1 ? "" : "s"}`, source: "derived" });
  }

  // Right after the admin badges, so a card's short list never drops it: for a
  // family it decides more than any other tag (all-packages-listing-checklist.md §2).
  const childFriendly: ResolvedTag[] = facts.childFriendly
    ? [{ key: "child-friendly", label: "Child Friendly", source: "derived" }]
    : [];

  return [...platform, ...childFriendly, ...computed, ...vendor, ...derived].slice(0, cap);
};

export type StoredTag = { slug: string; label: string; kind: string; isActive: boolean };

/** Builds the facts for one package from a query row plus its stats. */
export const tagFactsFor = (
  row: {
    route?: { name: string | null } | null;
    durationDays: number | null;
    durationHours?: number | null;
    participants?: string;
    publishedAt?: Date | null;
    tags?: StoredTag[];
  },
  stats: {
    beginnerFriendly: boolean;
    nextDepartureSeats: number | null;
    rating: number | null;
    reviewCount: number;
    isMostPopular: boolean;
  },
): PackageTagFacts => {
  const active = (row.tags ?? []).filter((tag) => tag.isActive);

  return {
    childFriendly: row.participants === "ALL_AGES" || row.participants === "ADULTS_AND_CHILDREN",
    routeName: row.route?.name ?? null,
    beginnerFriendly: stats.beginnerFriendly,
    durationDays: row.durationDays,
    durationHours: row.durationHours ?? null,
    publishedAt: row.publishedAt ?? null,
    nextDepartureSeats: stats.nextDepartureSeats,
    rating: stats.rating,
    reviewCount: stats.reviewCount,
    isMostPopular: stats.isMostPopular,
    vendorTags: active.filter((tag) => tag.kind === "VENDOR").map(({ slug, label }) => ({ slug, label })),
    platformTags: active.filter((tag) => tag.kind === "PLATFORM").map(({ slug, label }) => ({ slug, label })),
  };
};

/** Slugs of active stored tags, used by the `tag` filter. */
export const activeTagSlugs = (tags: StoredTag[] | undefined): string[] =>
  (tags ?? []).filter((tag) => tag.isActive).map((tag) => tag.slug);
