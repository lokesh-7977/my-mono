/**
 * Location page, ancestor chain and nearby places.
 * Spec: apps/docs/checklists/done/location/*.md
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../repositories/location.repository.js");
vi.mock("../repositories/trek-card.repository.js");
vi.mock("../utils/prisma.js", () => ({ prisma: {} }));

const Repo = await import("../repositories/location.repository.js");
const CardRepo = await import("../repositories/trek-card.repository.js");

const trekRow = (id: string, locationId: string, createdAt: string, extra: object = {}) => ({
  id, slug: id, name: id, locationId, createdAt: new Date(createdAt), coverImageUrl: null,
  difficulty: "MODERATE", durationDays: 5, distanceKm: 26, maxAltitude: 4287, isFeatured: false,
  featuredRank: null, featuredUpdatedAt: null, location: { name: locationId }, packages: [], ...extra,
});
const {
  resolveLocationAncestors,
  findNearbyLocations,
  getLocationPageService,
  updateLocationContentService,
} = await import("./location.service.js");

type Row = {
  id: string;
  name: string;
  type: string;
  parentId: string | null;
  slug?: string | null;
  heroImageUrl?: string | null;
  overview?: string | null;
  tagline?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  highlights?: unknown[];
  generalInfo?: unknown[];
};

const rows: Row[] = [
  { id: "IN", name: "India", type: "COUNTRY", parentId: null, slug: "india" },
  { id: "HP", name: "Himachal Pradesh", type: "STATE", parentId: "IN", slug: "himachal-pradesh", overview: "Mountains." },
  { id: "UK", name: "Uttarakhand", type: "STATE", parentId: "IN", slug: "uttarakhand" },
  { id: "KULLU", name: "Kullu", type: "DISTRICT", parentId: "HP", slug: "kullu", latitude: 31.96, longitude: 77.11 },
  { id: "MANDI", name: "Mandi", type: "DISTRICT", parentId: "HP", slug: "mandi", latitude: 31.71, longitude: 76.93 },
  { id: "KINNAUR", name: "Kinnaur", type: "DISTRICT", parentId: "HP", slug: "kinnaur", latitude: 31.65, longitude: 78.47 },
  { id: "CHAMBA", name: "Chamba", type: "DISTRICT", parentId: "HP", slug: "chamba", tagline: "Valleys", heroImageUrl: "https://img/chamba.jpg" },
];
const byId = new Map(rows.map((r) => [r.id, r]));

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(Repo.findLocationByIdRepo).mockImplementation(async (id: string) => (byId.get(id) ?? null) as never);
  vi.mocked(Repo.findLocationBySlug).mockImplementation(
    async (slug: string) => (rows.find((r) => r.slug === slug) ?? null) as never,
  );
  vi.mocked(Repo.findLocationsByParentId).mockImplementation(
    async (parentId: string) => rows.filter((r) => r.parentId === parentId) as never,
  );
  vi.mocked(CardRepo.findTrekCardRowsByLocationIds).mockResolvedValue([] as never);
  vi.mocked(Repo.findLocationsWithinRadius).mockResolvedValue([]);
});

describe("resolveLocationAncestors", () => {
  it("returns the chain from the top level down to the location itself", async () => {
    const chain = await resolveLocationAncestors("KULLU");
    expect(chain.map((c) => c.name)).toEqual(["India", "Himachal Pradesh", "Kullu"]);
    expect(chain[2]).toEqual({ id: "KULLU", name: "Kullu", type: "DISTRICT", slug: "kullu" });
  });

  it("returns an empty chain for a missing or empty location id", async () => {
    expect(await resolveLocationAncestors(null)).toEqual([]);
    expect(await resolveLocationAncestors("NOPE")).toEqual([]);
  });

  it("reads a backfilled chain from ancestorIds in one query", async () => {
    byId.set("MANALI", { id: "MANALI", name: "Manali", type: "URBAN_LOCAL_BODY", parentId: "KULLU", slug: "manali", ancestorIds: ["IN", "HP", "KULLU"], depth: 3 } as Row);
    vi.mocked(Repo.findPickerParents).mockImplementation(async (ids: string[]) => ids.map((id) => byId.get(id)!) as never);

    const chain = await resolveLocationAncestors("MANALI");

    expect(chain.map((c) => c.id)).toEqual(["IN", "HP", "KULLU", "MANALI"]);
    expect(Repo.findPickerParents).toHaveBeenCalledTimes(1);
    expect(Repo.findLocationByIdRepo).toHaveBeenCalledTimes(1);
    byId.delete("MANALI");
  });

  it("falls back to walking parentId when a stored ancestor is missing", async () => {
    byId.set("MANALI", { id: "MANALI", name: "Manali", type: "URBAN_LOCAL_BODY", parentId: "KULLU", ancestorIds: ["IN", "GONE"], depth: 2 } as Row);
    vi.mocked(Repo.findPickerParents).mockResolvedValue([byId.get("IN")!] as never);

    const chain = await resolveLocationAncestors("MANALI");

    expect(chain.map((c) => c.id)).toEqual(["IN", "HP", "KULLU", "MANALI"]);
    byId.delete("MANALI");
  });

  it("stops on a parent cycle instead of looping forever", async () => {
    byId.set("A", { id: "A", name: "A", type: "STATE", parentId: "B" });
    byId.set("B", { id: "B", name: "B", type: "STATE", parentId: "A" });
    const chain = await resolveLocationAncestors("A");
    expect(chain.length).toBeLessThanOrEqual(2);
    byId.delete("A");
    byId.delete("B");
  });
});

describe("findNearbyLocations", () => {
  const near = (...ids: string[]) =>
    ids.map((id) => ({ ...byId.get(id)!, parentName: "Himachal Pradesh" })) as never;

  it("returns locations within the radius in distance order, whatever their parent", async () => {
    vi.mocked(Repo.findLocationsWithinRadius).mockResolvedValue(near("MANDI", "UK", "KINNAUR"));
    const nearby = await findNearbyLocations(byId.get("KULLU") as never, 3);
    expect(nearby.map((n) => n.id)).toEqual(["MANDI", "UK", "KINNAUR"]);
  });

  it("searches around the location and excludes it plus the ids it is given", async () => {
    await findNearbyLocations(byId.get("KULLU") as never, 8, ["IN", "HP"]);
    expect(Repo.findLocationsWithinRadius).toHaveBeenCalledWith({
      latitude: 31.96,
      longitude: 77.11,
      radiusKm: 500,
      excludeIds: ["KULLU", "IN", "HP"],
      limit: 8,
    });
  });

  it("fills spare slots only with relatives that have no coordinates", async () => {
    vi.mocked(Repo.findLocationsWithinRadius).mockResolvedValue(near("MANDI"));
    const nearby = await findNearbyLocations(byId.get("KULLU") as never, 8);
    // KINNAUR has coordinates but was not within the radius, so it stays out.
    expect(nearby.map((n) => n.id)).toEqual(["MANDI", "CHAMBA", "UK"]);
  });

  it("falls back to the hierarchy when the geo query fails (e.g. index not created yet)", async () => {
    vi.mocked(Repo.findLocationsWithinRadius).mockRejectedValue(
      new Error("unable to find index for $geoNear query"),
    );
    const nearby = await findNearbyLocations(byId.get("KULLU") as never, 8);
    expect(nearby.map((n) => n.id)).toEqual(["CHAMBA", "KINNAUR", "MANDI", "UK"]);
  });

  it("does not run a geo query when the location has no coordinates", async () => {
    await findNearbyLocations(byId.get("CHAMBA") as never, 8);
    expect(Repo.findLocationsWithinRadius).not.toHaveBeenCalled();
  });

  it("works for a top-level location that has coordinates but no parent", async () => {
    vi.mocked(Repo.findLocationsWithinRadius).mockResolvedValue(near("MANDI"));
    const nearby = await findNearbyLocations(
      { id: "X", name: "X", type: "COUNTRY", parentId: null, latitude: 1, longitude: 2 },
      8,
    );
    expect(nearby.map((n) => n.id)).toEqual(["MANDI"]);
  });

  it("puts siblings with content first when there are no coordinates", async () => {
    const nearby = await findNearbyLocations(byId.get("HP") as never, 8);
    expect(nearby.map((n) => n.name)).toEqual(["Uttarakhand"]);
  });

  it("returns the card shape with parent name and image", async () => {
    const nearby = await findNearbyLocations(byId.get("MANDI") as never, 8);
    expect(nearby.find((n) => n.id === "CHAMBA")).toEqual({
      id: "CHAMBA",
      name: "Chamba",
      slug: "chamba",
      type: "DISTRICT",
      heroImageUrl: "https://img/chamba.jpg",
      parentName: "Himachal Pradesh",
    });
  });

  it("respects the limit", async () => {
    const nearby = await findNearbyLocations(byId.get("KULLU") as never, 1);
    expect(nearby).toHaveLength(1);
  });

  it("falls back to the parent's siblings when the location has no siblings", async () => {
    vi.mocked(Repo.findLocationsByParentId).mockImplementation(async (parentId: string) =>
      (parentId === "IN" ? rows.filter((r) => r.parentId === "IN") : rows.filter((r) => r.id === "KULLU")) as never,
    );
    const nearby = await findNearbyLocations(byId.get("KULLU") as never, 8);
    expect(nearby.map((n) => n.name)).toEqual(["Uttarakhand"]);
  });
});

describe("getLocationPageService", () => {
  it("404s for an unknown slug", async () => {
    await expect(getLocationPageService("nowhere")).rejects.toMatchObject({ statusCode: 404 });
  });

  it("returns content, ancestors, nearby places, popular treks and empty experiences", async () => {
    vi.mocked(CardRepo.findTrekCardRowsByLocationIds).mockResolvedValue([
      trekRow("hampta-pass", "KULLU", "2026-01-01", {
        location: { name: "Kullu" },
        packages: [{ schedules: [{ price: 9600, adultPrice: 9600, childPrice: null, currency: "INR" }], reviews: [{ rating: 5 }, { rating: 4 }] }],
      }),
    ] as never);

    const page = await getLocationPageService("himachal-pradesh");

    expect(page).toMatchObject({
      id: "HP",
      slug: "himachal-pradesh",
      isCurated: true,
      overview: "Mountains.",
      tagline: null,
      highlights: [],
      generalInfo: [],
      experiences: [],
    });
    expect(page.ancestors.map((a) => a.name)).toEqual(["India", "Himachal Pradesh"]);
    expect(page.nearbyPlaces.map((n) => n.name)).toEqual(["Uttarakhand"]);
    // Full trek card: price and rating come from the trek's packages.
    expect(page.popularTreks[0]).toMatchObject({
      slug: "hampta-pass", locationName: "Kullu", startingPrice: 9600, rating: 4.5, distanceKm: 26, maxAltitudeFt: 14065,
    });

    // Treks linked to the location itself, its direct children, or its nearby locations.
    const ids = vi.mocked(CardRepo.findTrekCardRowsByLocationIds).mock.calls[0]![0];
    expect(new Set(ids)).toEqual(new Set(["HP", "KULLU", "MANDI", "KINNAUR", "CHAMBA", "UK"]));
  });

  it("lists the location's own treks first, then its children's, then nearby ones", async () => {
    vi.mocked(Repo.findLocationsWithinRadius).mockResolvedValue([
      { ...byId.get("MANDI"), parentName: "Himachal Pradesh" },
    ] as never);
    vi.mocked(CardRepo.findTrekCardRowsByLocationIds).mockResolvedValue([
      trekRow("near-newest", "MANDI", "2026-06-01"),
      trekRow("own-old", "KULLU", "2025-01-01"),
      trekRow("own-new", "KULLU", "2026-01-01"),
    ] as never);

    const page = await getLocationPageService("kullu");

    expect(page.popularTreks.map((t) => t.slug)).toEqual(["own-new", "own-old", "near-newest"]);
  });

  it("includes treks of locations found by distance, and never lists an ancestor as nearby", async () => {
    vi.mocked(Repo.findLocationsWithinRadius).mockResolvedValue([
      { ...byId.get("MANDI"), parentName: "Himachal Pradesh" },
    ] as never);

    const page = await getLocationPageService("kullu");

    expect(page.nearbyPlaces[0]!.id).toBe("MANDI");
    expect(vi.mocked(CardRepo.findTrekCardRowsByLocationIds).mock.calls[0]![0]).toContain("MANDI");
    expect(vi.mocked(Repo.findLocationsWithinRadius).mock.calls[0]![0].excludeIds).toEqual(
      expect.arrayContaining(["KULLU", "HP", "IN"]),
    );
  });

  it("marks a location with no written content as not curated", async () => {
    const page = await getLocationPageService("uttarakhand");
    expect(page.isCurated).toBe(false);
  });
});

describe("updateLocationContentService", () => {
  it("404s for an unknown location", async () => {
    await expect(updateLocationContentService("NOPE", { tagline: "x" })).rejects.toMatchObject({ statusCode: 404 });
  });

  it("409s when the slug belongs to another location", async () => {
    await expect(updateLocationContentService("KULLU", { slug: "mandi" })).rejects.toMatchObject({ statusCode: 409 });
  });

  it("moves the geo point when only one coordinate changes", async () => {
    await updateLocationContentService("KULLU", { latitude: 32 });
    expect(Repo.updateLocationContent).toHaveBeenCalledWith("KULLU", {
      latitude: 32,
      geoPoint: { type: "Point", coordinates: [77.11, 32] },
    });
  });

  it("clears the geo point when a coordinate is cleared", async () => {
    await updateLocationContentService("KULLU", { latitude: null });
    expect(Repo.updateLocationContent).toHaveBeenCalledWith("KULLU", {
      latitude: null,
      geoPoint: null,
    });
  });

  it("saves the content", async () => {
    vi.mocked(Repo.updateLocationContent).mockResolvedValue({ id: "KULLU" } as never);
    await updateLocationContentService("KULLU", { slug: "kullu", tagline: "Valley of gods" });
    expect(Repo.updateLocationContent).toHaveBeenCalledWith("KULLU", { slug: "kullu", tagline: "Valley of gods" });
  });
});
