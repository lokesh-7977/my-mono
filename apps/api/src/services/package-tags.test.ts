/** apps/docs/checklists/done/package/package-tagging-checklist.md */
import { describe, expect, it, vi } from "vitest";

vi.mock("../utils/prisma.js", () => ({ prisma: {} }));

const {
  resolvePackageTags,
  mostPopularPackageIds,
  LIMITED_SEATS_THRESHOLD,
  NEW_PACKAGE_DAYS,
  TOP_RATED_MIN_RATING,
  TOP_RATED_MIN_REVIEWS,
} = await import("./package-tags.service.js");

const now = new Date("2026-12-01T00:00:00Z");
const DAY = 86_400_000;

const base = {
  routeName: "Route 1",
  beginnerFriendly: true,
  durationDays: 5,
  publishedAt: new Date(now.getTime() - 90 * DAY),
  nextDepartureSeats: 12,
  rating: 4.2,
  reviewCount: 8,
  isMostPopular: false,
  vendorTags: [] as { slug: string; label: string }[],
  platformTags: [] as { slug: string; label: string }[],
};

const keys = (tags: { key: string }[]) => tags.map((t) => t.key);

describe("rules", () => {
  it("uses the agreed thresholds", () => {
    expect(LIMITED_SEATS_THRESHOLD).toBe(5);
    expect(NEW_PACKAGE_DAYS).toBe(30);
    expect(TOP_RATED_MIN_RATING).toBe(4.5);
    expect(TOP_RATED_MIN_REVIEWS).toBe(5);
  });
});

describe("resolvePackageTags", () => {
  it("returns derived facts when nothing else applies", () => {
    expect(resolvePackageTags(base, now)).toEqual([
      { key: "route", label: "Route 1", source: "derived" },
      { key: "beginner-friendly", label: "Beginner Friendly", source: "derived" },
      { key: "duration", label: "5 Days", source: "derived" },
    ]);
  });

  it("orders platform, computed, vendor, then derived", () => {
    const tags = resolvePackageTags(
      {
        ...base,
        isMostPopular: true,
        vendorTags: [{ slug: "camping", label: "Camping" }],
        platformTags: [{ slug: "editors-pick", label: "Editor's Pick" }],
      },
      now,
    );
    expect(tags.map((t) => t.source)).toEqual(["platform", "computed", "vendor", "derived", "derived", "derived"]);
    expect(keys(tags).slice(0, 3)).toEqual(["editors-pick", "most-popular", "camping"]);
  });

  it("marks Top Rated at 4.5+ with 5+ reviews only", () => {
    expect(keys(resolvePackageTags({ ...base, rating: 4.5, reviewCount: 5 }, now))).toContain("top-rated");
    expect(keys(resolvePackageTags({ ...base, rating: 4.9, reviewCount: 4 }, now))).not.toContain("top-rated");
    expect(keys(resolvePackageTags({ ...base, rating: 4.4, reviewCount: 50 }, now))).not.toContain("top-rated");
  });

  it("marks New within 30 days of publishing", () => {
    expect(keys(resolvePackageTags({ ...base, publishedAt: new Date(now.getTime() - 29 * DAY) }, now))).toContain("new");
    expect(keys(resolvePackageTags({ ...base, publishedAt: new Date(now.getTime() - 31 * DAY) }, now))).not.toContain("new");
    expect(keys(resolvePackageTags({ ...base, publishedAt: null }, now))).not.toContain("new");
  });

  it("marks Almost Full when the next departure has 1-5 seats left", () => {
    expect(keys(resolvePackageTags({ ...base, nextDepartureSeats: 5 }, now))).toContain("almost-full");
    expect(keys(resolvePackageTags({ ...base, nextDepartureSeats: 6 }, now))).not.toContain("almost-full");
    expect(keys(resolvePackageTags({ ...base, nextDepartureSeats: 0 }, now))).not.toContain("almost-full");
    expect(keys(resolvePackageTags({ ...base, nextDepartureSeats: null }, now))).not.toContain("almost-full");
  });

  it("skips missing derived facts", () => {
    const tags = resolvePackageTags({ ...base, routeName: null, beginnerFriendly: false, durationDays: null }, now);
    expect(tags).toEqual([]);
    expect(resolvePackageTags({ ...base, routeName: null, beginnerFriendly: false, durationDays: 1 }, now)[0]!.label).toBe("1 Day");
  });

  it("shows hours for a single-day trek that has them", () => {
    const label = (durationDays: number, durationHours: number | null) =>
      resolvePackageTags({ ...base, routeName: null, beginnerFriendly: false, durationDays, durationHours }, now)[0]!.label;
    expect(label(1, 6)).toBe("6 Hours");
    expect(label(1, 1)).toBe("1 Hour");
    expect(label(1, null)).toBe("1 Day");
    expect(label(3, 6)).toBe("3 Days");
  });

  it("keeps Child Friendly inside a capped card list, after platform tags", () => {
    const tags = resolvePackageTags({
      ...base, childFriendly: true, isMostPopular: true, rating: 4.9, reviewCount: 9,
      platformTags: [{ slug: "verified", label: "Verified" }],
      vendorTags: [{ slug: "camping", label: "Camping" }],
    }, now, 3);
    expect(keys(tags)).toEqual(["verified", "child-friendly", "most-popular"]);
  });

  it("applies a cap after ordering", () => {
    const tags = resolvePackageTags({ ...base, isMostPopular: true }, now, 2);
    expect(keys(tags)).toEqual(["most-popular", "route"]);
  });
});

describe("mostPopularPackageIds", () => {
  it("takes the top 10% (at least one) of packages with 3+ bookings", () => {
    const counts = new Map<string, number>([
      ...Array.from({ length: 20 }, (_, i) => [`p${i}`, i + 3] as [string, number]),
      ["tiny", 2],
    ]);
    expect([...mostPopularPackageIds(counts)].sort()).toEqual(["p18", "p19"]);
  });

  it("returns the single best package when few qualify, and none below the minimum", () => {
    expect([...mostPopularPackageIds(new Map([["a", 3], ["b", 7]]))]).toEqual(["b"]);
    expect(mostPopularPackageIds(new Map([["a", 2]])).size).toBe(0);
  });
});
