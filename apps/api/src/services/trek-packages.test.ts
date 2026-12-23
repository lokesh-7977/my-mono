/** apps/docs/checklists/done/master-trek/trek-packages-listing-checklist.md */
import { parse as parseJson } from "secure-json-parse";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../utils/prisma.js", () => ({ prisma: {} }));
vi.mock("../repositories/trek-package.repository.js");
vi.mock("../repositories/location.repository.js", () => ({ findPickerParents: vi.fn() }));
vi.mock("../repositories/package.repository.js", () => ({ findLocationAndDescendantIds: vi.fn() }));
vi.mock("../repositories/team.repository.js", () => ({ findTeamsMemberRoles: vi.fn() }));
vi.mock("../repositories/wishlist.repository.js", () => ({ findWishlistIds: vi.fn(), findWishlistPage: vi.fn() }));
vi.mock("./booking-stats.service.js", async (orig) => ({
  ...(await orig<object>()),
  getBookingCounts: vi.fn(),
}));

const Repo = await import("../repositories/trek-package.repository.js");
const Locations = await import("../repositories/location.repository.js");
const PackageRepo = await import("../repositories/package.repository.js");
const Wishlist = await import("../repositories/wishlist.repository.js");
const Teams = await import("../repositories/team.repository.js");
const Stats = await import("./booking-stats.service.js");
const { listTrekPackagesService, listPublicPackages, listWishlistPackages } = await import("./trek-package.service.js");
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
  ecoRating: null,
  teamId: null,
  masterTrek: { name: "Triund", slug: "triund", coverImageUrl: "https://img/trek.jpg", maxAltitude: 4270, difficulty: "MODERATE" },
  location: null,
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
  vi.mocked(Wishlist.findWishlistIds).mockResolvedValue(new Set());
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
      slug: "a",
      masterTrek: { name: "Triund", slug: "triund" },
      location: null,
      isWishlisted: false,
      title: "Package a",
      image: "https://img/a.jpg",
      difficulty: "MODERATE",
      durationDays: 5,
      durationHours: null,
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
      takingBookings: true,
      bookingBlockReason: null,
      ecoRating: null,
    });
  });

  it("marks an under-qualified team's package, reading the page's teams once", async () => {
    vi.mocked(Repo.findTrekPackageRows).mockResolvedValue([{ ...pkg("a"), teamId: "team" }, { ...pkg("b"), teamId: "team" }, pkg("c")] as never);
    vi.mocked(Teams.findTeamsMemberRoles).mockResolvedValue(new Map([["team", ["LOCAL_TRAIL_GUIDE"]]]) as never);
    const { packages } = await listTrekPackagesService("t1", query());
    expect(Object.fromEntries(packages.map((p) => [p.id, p.takingBookings]))).toEqual({ a: false, b: false, c: true });
    expect(packages.find((p) => p.id === "a")!.bookingBlockReason).toBe("Needs an approved Trek Leader");
    expect(Teams.findTeamsMemberRoles).toHaveBeenCalledOnce();
  });

  it("filters by the staff eco rating", async () => {
    vi.mocked(Repo.findTrekPackageRows).mockResolvedValue([{ ...pkg("a"), ecoRating: 4 }, { ...pkg("b"), ecoRating: 2 }, pkg("c")] as never);
    const { packages } = await listTrekPackagesService("t1", query({ minEcoRating: "3" }));
    expect(packages.map((p) => [p.id, p.ecoRating])).toEqual([["a", 4]]);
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

describe("public package cards", () => {
  it("combines descendant, specialty and difficulty filters and personalizes only the returned page", async () => {
    const town = { id: "town", name: "McLeod Ganj", type: "URBAN_LOCAL_BODY", parentId: "state", slug: null };
    vi.mocked(PackageRepo.findLocationAndDescendantIds).mockResolvedValue(["state", "town"]);
    vi.mocked(Locations.findPickerParents).mockResolvedValue([
      { id: "state", name: "Himachal Pradesh", type: "STATE", parentId: null, slug: null },
    ]);
    vi.mocked(Repo.findTrekPackageRows).mockResolvedValue([
      { ...pkg("a", { price: 4500 }), location: town, tags: [{ slug: "snow", label: "Snow", isActive: true, kind: "VENDOR" }] },
      { ...pkg("b", { price: 3000, difficulty: "EASY" }), location: town, tags: [{ slug: "snow", label: "Snow", isActive: true, kind: "VENDOR" }] },
      { ...pkg("c", { price: 2500 }), location: town },
    ] as never);
    vi.mocked(Wishlist.findWishlistIds).mockResolvedValue(new Set(["b"]));
    const filters = query({ search: "SNOW", locationId: "state", difficulty: ["EASY", "MODERATE"], maxPrice: 5000, sort: "price_asc", limit: 1 });
    const first = await listPublicPackages(filters, "user");
    expect(Repo.findTrekPackageRows).toHaveBeenCalledWith(expect.objectContaining({
      locationId: { in: ["state", "town"] },
      difficulty: { in: ["EASY", "MODERATE"] },
    }));
    expect(first).toMatchObject({ total: 2, hasNextPage: true, nextCursor: "b" });
    expect(first.packages).toMatchObject([{ id: "b", isWishlisted: true, location: { name: town.name, state: "Himachal Pradesh" } }]);
    expect(Wishlist.findWishlistIds).toHaveBeenLastCalledWith("user", ["b"]);
    expect(ids(await listPublicPackages({ ...filters, cursor: first.nextCursor! }, "user"))).toEqual(["a"]);
  });

  it("keeps wishlist save order and uses wishlist item cursors", async () => {
    const createdAt = new Date("2026-12-01T00:00:00Z");
    vi.mocked(Wishlist.findWishlistPage).mockResolvedValue([
      { id: "save-b", packageId: "b", createdAt },
      { id: "save-a", packageId: "a", createdAt },
      { id: "save-c", packageId: "c", createdAt },
    ]);
    const page = await listWishlistPackages("user", 2);
    expect(page).toMatchObject({
      items: [{ id: "b", isWishlisted: true }, { id: "a", isWishlisted: true }],
      hasNextPage: true,
    });
    expect(parseJson(Buffer.from(page.nextCursor!, "base64url").toString("utf8"))).toEqual({
      id: "save-a",
      key: createdAt.toISOString(),
    });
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
