/** apps/docs/checklists/done/package/package-ascent-descent-stats-checklist.md */
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../utils/prisma.js", () => ({ prisma: {} }));
vi.mock("../repositories/package.repository.js");
vi.mock("../repositories/master-trek.repository.js");
vi.mock("../repositories/location.repository.js");

const Repo = await import("../repositories/package.repository.js");
const { createPackageItineraryService } = await import("./package.service.js");
const { UpdatePackageBasicsSchema } = await import("../validators/package.validator.js");
const { TrekRouteInputSchema } = await import("../validators/master-trek.validator.js");

const route = {
  id: "r1",
  ascentDistanceKm: 6.5,
  ascentTime: "5 - 6 hours",
  descentDistanceKm: 4,
  descentTime: "3 hours",
};

const pkg = (extra: Record<string, unknown> = {}) => ({
  id: "p1",
  createdByUserId: "v1",
  masterTrekId: "t1",
  routeId: null,
  ascentDistanceKm: null,
  ascentTime: null,
  descentDistanceKm: null,
  descentTime: null,
  ...extra,
});

const input = { routeId: "r1", days: [{ dayNumber: 1, title: "Day one", description: "Walk to camp" }] };

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(Repo.findRouteForMasterTrek).mockResolvedValue(route as never);
  vi.mocked(Repo.createPackageItinerary).mockResolvedValue({ id: "p1" } as never);
  vi.mocked(Repo.findPackageItineraryImageUrls).mockResolvedValue([]);
  vi.mocked(Repo.findMasterTrekRouteImageUrls).mockResolvedValue([]);
});

/** Days as stored: images resolved (none sent here). */
const storedDays = input.days.map((day) => ({ ...day, imageUrls: [] }));

describe("prefill from the route when the itinerary is created", () => {
  it("copies the route's ascent and descent onto the package", async () => {
    vi.mocked(Repo.findPackageById).mockResolvedValue(pkg() as never);

    await createPackageItineraryService("v1", "p1", input as never).catch(() => undefined);

    expect(Repo.createPackageItinerary).toHaveBeenCalledWith("p1", "r1", "MULTI_DAY", storedDays, {
      ascentDistanceKm: 6.5,
      ascentTime: "5 - 6 hours",
      descentDistanceKm: 4,
      descentTime: "3 hours",
    });
  });

  it("keeps values the vendor already set", async () => {
    vi.mocked(Repo.findPackageById).mockResolvedValue(pkg({ ascentTime: "4 hours", descentDistanceKm: 3.2 }) as never);

    await createPackageItineraryService("v1", "p1", input as never).catch(() => undefined);

    expect(Repo.createPackageItinerary).toHaveBeenCalledWith("p1", "r1", "MULTI_DAY", storedDays, {
      ascentDistanceKm: 6.5,
      descentTime: "3 hours",
    });
  });
});

describe("validation", () => {
  it("vendor can edit the four stats in the basics step", () => {
    const ok = UpdatePackageBasicsSchema.safeParse({
      ascentDistanceKm: 6.5,
      ascentTime: 5.5,
      descentDistanceKm: 4,
      descentTime: "3",
    });
    expect(ok.success).toBe(true);
    // Hours are numeric and stored as a plain number string (frontend-integration-checklist.md §3).
    expect(ok.data).toMatchObject({ ascentTime: "5.5", descentTime: "3" });
    expect(UpdatePackageBasicsSchema.safeParse({ ascentTime: "5 - 6 hours" }).success).toBe(false);
    expect(UpdatePackageBasicsSchema.safeParse({ ascentTime: 0 }).success).toBe(false);
    expect(UpdatePackageBasicsSchema.safeParse({ ascentTime: 49 }).success).toBe(false);
    expect(UpdatePackageBasicsSchema.safeParse({ ascentDistanceKm: -1 }).success).toBe(false);
    expect(UpdatePackageBasicsSchema.safeParse({ ascentTime: null }).success).toBe(true);
  });

  it("route templates accept ascent and descent distance", () => {
    expect(TrekRouteInputSchema.shape.ascentDistanceKm.safeParse(6.5).success).toBe(true);
    expect(TrekRouteInputSchema.shape.descentDistanceKm.safeParse(undefined).success).toBe(true);
  });
});
