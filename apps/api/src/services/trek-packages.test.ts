/** apps/docs/checklists/done/master-trek/trek-packages-listing-checklist.md */
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../utils/prisma.js", () => ({ prisma: {} }));
vi.mock("../repositories/trek-package.repository.js");
vi.mock("./booking-stats.service.js", async (orig) => ({
  ...(await orig<object>()),
  getBookingCounts: vi.fn(),
}));

const Repo = await import("../repositories/trek-package.repository.js");
const Stats = await import("./booking-stats.service.js");
const { listTrekPackagesService } = await import("./trek-package.service.js");
const { TrekPackagesQuerySchema } = await import("../validators/package.validator.js");

const DAY = 86_400_000;
const soon = (d: number) => new Date(Date.now() + d * DAY);

const pkg = (id: string, o: { price?: number | null; ratings?: number[]; days?: number; difficulty?: string; created?: string; startIn?: number } = {}) => ({
  id,
  title: `Package ${id}`,
  galleryImages: o.price === null ? [] : [`https://img/${id}.jpg`],
  durationDays: o.days ?? 5,
  distanceKm: 26,
  difficulty: o.difficulty ?? "MODERATE",
  createdAt: new Date(o.created ?? "2026-01-01"),
  masterTrek: { coverImageUrl: "https://img/trek.jpg", maxAltitude: 4270 },
  createdBy: { id: `g-${id}`, name: `Guide ${id}`, avatarUrl: null },
  schedules:
    o.price === null
      ? []
      : [{ price: o.price ?? 10000, adultPrice: null, childPrice: null, currency: "INR", startDate: soon(o.startIn ?? 20), endDate: soon((o.startIn ?? 20) + 5) }],
  reviews: (o.ratings ?? []).map((rating) => ({ rating })),
});

const query = (q: Record<string, unknown> = {}) => TrekPackagesQuerySchema.parse(q);

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(Repo.findActiveTrekById).mockResolvedValue({ id: "t1" } as never);
  vi.mocked(Stats.getBookingCounts).mockResolvedValue({
    byPackage: new Map([["a", 3], ["c", 9]]),
    byTrek: new Map(),
  });
  vi.mocked(Repo.findTrekPackageRows).mockResolvedValue([
    pkg("a", { price: 12000, ratings: [5, 4], created: "2026-03-01" }),
    pkg("b", { price: 8000, ratings: [], days: 3, difficulty: "EASY", created: "2026-05-01" }),
    pkg("c", { price: 15000, ratings: [4], days: 7, created: "2026-02-01", startIn: 60 }),
    pkg("d", { price: null, created: "2026-04-01" }),
  ] as never);
});

const ids = (r: { packages: { id: string }[] }) => r.packages.map((p) => p.id);

describe("listTrekPackagesService", () => {
  it("404s when the trek is not active", async () => {
    vi.mocked(Repo.findActiveTrekById).mockResolvedValue(null as never);
    await expect(listTrekPackagesService("nope", query())).rejects.toMatchObject({ statusCode: 404 });
  });

  it("defaults to most booked first, packages without bookings last by newest", async () => {
    expect(ids(await listTrekPackagesService("t1", query()))).toEqual(["c", "a", "b", "d"]);
  });

  it("returns the package card shape", async () => {
    const result = await listTrekPackagesService("t1", query());
    expect(result.packages.find((p) => p.id === "a")).toEqual({
      id: "a",
      title: "Package a",
      image: "https://img/a.jpg",
      difficulty: "MODERATE",
      durationDays: 5,
      distanceKm: 26,
      maxAltitudeFt: 14009,
      startingPrice: 12000,
      currency: "INR",
      rating: 4.5,
      reviewCount: 2,
      bookingCount: 3,
      nextDepartureDate: expect.any(Date),
      guide: { id: "g-a", name: "Guide a", avatarUrl: null },
      tags: [{ key: "duration", label: "5 Days", source: "derived" }],
    });
  });

  it("falls back to the trek cover when a package has no images", async () => {
    const result = await listTrekPackagesService("t1", query());
    expect(result.packages.find((p) => p.id === "d")!.image).toBe("https://img/trek.jpg");
  });

  it.each([
    ["price_asc", ["b", "a", "c", "d"]],
    ["price_desc", ["c", "a", "b", "d"]],
    ["rating_desc", ["a", "c", "b", "d"]],
    ["newest", ["b", "d", "a", "c"]],
  ])("sorts by %s with missing values last", async (sort, expected) => {
    expect(ids(await listTrekPackagesService("t1", query({ sort })))).toEqual(expected);
  });

  it("filters by difficulty, duration, price, rating and departure window", async () => {
    expect(ids(await listTrekPackagesService("t1", query({ difficulty: "EASY" })))).toEqual(["b"]);
    expect(ids(await listTrekPackagesService("t1", query({ minDuration: "6" })))).toEqual(["c"]);
    expect(ids(await listTrekPackagesService("t1", query({ maxPrice: "12000" })))).toEqual(["a", "b"]);
    expect(ids(await listTrekPackagesService("t1", query({ minRating: "4.5" })))).toEqual(["a"]);
    expect(
      ids(await listTrekPackagesService("t1", query({ startDate: soon(50).toISOString(), endDate: soon(70).toISOString() }))),
    ).toEqual(["c"]);
  });

  it("paginates", async () => {
    const page2 = await listTrekPackagesService("t1", query({ page: "2", limit: "3" }));
    expect(ids(page2)).toEqual(["d"]);
    expect(page2).toMatchObject({ total: 4, page: 2, limit: 3, hasNextPage: false });
  });
});

describe("tags on trek package cards (package-tagging-checklist.md)", () => {
  beforeEach(() => {
    vi.mocked(Repo.findTrekPackageRows).mockResolvedValue([
      {
        ...pkg("a", { price: 12000, ratings: [5, 5, 5, 5, 5], created: "2026-03-01" }),
        route: { name: "Route 1" },
        masterTrek: { coverImageUrl: null, maxAltitude: 4270, beginnerFriendly: true },
        tags: [
          { slug: "camping", label: "Camping", kind: "VENDOR", isActive: true },
          { slug: "editors-pick", label: "Editor's Pick", kind: "PLATFORM", isActive: true },
          { slug: "retired", label: "Retired", kind: "VENDOR", isActive: false },
        ],
      },
      { ...pkg("b", { price: 8000 }), tags: [{ slug: "snow", label: "Snow", kind: "VENDOR", isActive: true }] },
    ] as never);
  });

  it("returns at most 3 resolved tags per card, platform and computed first", async () => {
    const result = await listTrekPackagesService("t1", query());
    const a = result.packages.find((p) => p.id === "a")!;
    expect(a.tags).toEqual([
      { key: "editors-pick", label: "Editor's Pick", source: "platform" },
      { key: "top-rated", label: "Top Rated", source: "computed" },
      { key: "camping", label: "Camping", source: "vendor" },
    ]);
  });

  it("filters by vendor or platform tag slug (any of the given tags)", async () => {
    expect(ids(await listTrekPackagesService("t1", query({ tag: "snow" })))).toEqual(["b"]);
    expect(ids(await listTrekPackagesService("t1", query({ tag: ["snow", "editors-pick"] })))).toEqual(["a", "b"]);
    expect(ids(await listTrekPackagesService("t1", query({ tag: "retired" })))).toEqual([]);
  });
});
