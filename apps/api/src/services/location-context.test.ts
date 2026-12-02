/**
 * Trek and package detail responses carry the location ancestor chain and
 * nearby locations (location-ancestor-chain-checklist.md §3-§4,
 * nearby-places-dynamic-lookup-checklist.md §1).
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../utils/prisma.js", () => ({ prisma: {} }));
vi.mock("../repositories/location.repository.js");
vi.mock("../repositories/master-trek.repository.js");
vi.mock("../repositories/package.repository.js");
vi.mock("./booking-stats.service.js", async (orig) => ({
  ...(await orig<object>()),
  getBookingCounts: async () => ({ byPackage: new Map(), byTrek: new Map() }),
}));
vi.mock("../repositories/guide-profile.repository.js", () => ({
  findGuideProfileData: async () => ({ certifications: [], badges: [], vendorProfile: null, reviews: [] }),
}));

const LocationRepo = await import("../repositories/location.repository.js");
const TrekRepo = await import("../repositories/master-trek.repository.js");
const PackageRepo = await import("../repositories/package.repository.js");
const { getLocationContextService } = await import("./location.service.js");
const { getMasterTrekBySlugUserService, getMasterTrekByIdUserService } = await import("./master-trek.service.js");
const { getPublicPackageDetailService } = await import("./package.service.js");

const nodes: Record<string, { id: string; name: string; type: string; parentId: string | null; slug: string }> = {
  HP: { id: "HP", name: "Himachal Pradesh", type: "STATE", parentId: null, slug: "himachal-pradesh" },
  KULLU: { id: "KULLU", name: "Kullu", type: "DISTRICT", parentId: "HP", slug: "kullu" },
  MANDI: { id: "MANDI", name: "Mandi", type: "DISTRICT", parentId: "HP", slug: "mandi" },
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(LocationRepo.findLocationByIdRepo).mockImplementation(async (id: string) => (nodes[id] ?? null) as never);
  vi.mocked(LocationRepo.findLocationsByParentId).mockImplementation(
    async (parentId: string) => Object.values(nodes).filter((n) => n.parentId === parentId) as never,
  );
});

describe("getLocationContextService", () => {
  it("returns the ancestor chain and nearby locations", async () => {
    const ctx = await getLocationContextService("KULLU");
    expect(ctx.locationAncestors.map((a) => a.slug)).toEqual(["himachal-pradesh", "kullu"]);
    expect(ctx.nearbyLocations.map((n) => n.slug)).toEqual(["mandi"]);
  });

  it("returns empty lists when there is no location", async () => {
    expect(await getLocationContextService(null)).toEqual({ locationAncestors: [], nearbyLocations: [] });
  });
});

describe("trek detail", () => {
  const trek = { id: "t1", status: "ACTIVE", locationId: "KULLU", packages: [] };

  it("by slug includes locationAncestors and nearbyLocations", async () => {
    vi.mocked(TrekRepo.getMasterTrekBySlugUser).mockResolvedValue(trek as never);
    const result = await getMasterTrekBySlugUserService("hampta");
    expect(result.locationAncestors.map((a) => a.name)).toEqual(["Himachal Pradesh", "Kullu"]);
    expect(result.nearbyLocations.map((n) => n.name)).toEqual(["Mandi"]);
  });

  it("by id includes locationAncestors", async () => {
    vi.mocked(TrekRepo.getMasterTrekByIdUser).mockResolvedValue(trek as never);
    const result = await getMasterTrekByIdUserService("t1");
    expect(result.locationAncestors).toHaveLength(2);
  });
});

describe("package detail", () => {
  it("uses the package's own location, falling back to the trek's", async () => {
    vi.mocked(PackageRepo.findPublicPackageDetail).mockResolvedValue({
      id: "p1",
      location: null,
      locationId: null,
      galleryImages: [],
      schedules: [],
      itineraryDays: [],
      inclusions: [],
      exclusions: [],
      packingList: [],
      createdBy: { id: "v1", name: "V", avatarUrl: null },
      team: null,
      masterTrek: {
        id: "t1",
        locationId: "KULLU",
        location: { id: "KULLU", name: "Kullu" },
        nearbyPlaces: [],
        activities: [],
        faqs: [],
      },
    } as never);

    const result = await getPublicPackageDetailService("p1");
    expect(result.locationAncestors.map((a) => a.slug)).toEqual(["himachal-pradesh", "kullu"]);
    expect(result.nearbyLocations.map((n) => n.slug)).toEqual(["mandi"]);
  });
});
