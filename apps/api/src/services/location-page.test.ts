/**
 * Location page, ancestor chain and nearby places.
 * Spec: apps/docs/checklists/location/*.md
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../repositories/location.repository.js");
vi.mock("../utils/prisma.js", () => ({ prisma: {} }));

const Repo = await import("../repositories/location.repository.js");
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
  vi.mocked(Repo.findActiveTreksByLocationIds).mockResolvedValue([] as never);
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
  it("orders siblings by distance when coordinates exist, excluding the location itself", async () => {
    const nearby = await findNearbyLocations(byId.get("KULLU") as never, 8);
    expect(nearby.map((n) => n.name).slice(0, 2)).toEqual(["Mandi", "Kinnaur"]);
    expect(nearby.find((n) => n.id === "KULLU")).toBeUndefined();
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
    vi.mocked(Repo.findActiveTreksByLocationIds).mockResolvedValue([
      { id: "t1", name: "Hampta Pass", slug: "hampta-pass", coverImageUrl: null, difficulty: "MODERATE", durationDays: 5, location: { name: "Kullu" } },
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
    expect(page.popularTreks[0]).toMatchObject({ slug: "hampta-pass", locationName: "Kullu" });

    // Treks linked to the location itself, its direct children, or its nearby locations.
    const ids = vi.mocked(Repo.findActiveTreksByLocationIds).mock.calls[0]![0];
    expect(new Set(ids)).toEqual(new Set(["HP", "KULLU", "MANDI", "KINNAUR", "CHAMBA", "UK"]));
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

  it("saves the content", async () => {
    vi.mocked(Repo.updateLocationContent).mockResolvedValue({ id: "KULLU" } as never);
    await updateLocationContentService("KULLU", { slug: "kullu", tagline: "Valley of gods" });
    expect(Repo.updateLocationContent).toHaveBeenCalledWith("KULLU", { slug: "kullu", tagline: "Valley of gods" });
  });
});
