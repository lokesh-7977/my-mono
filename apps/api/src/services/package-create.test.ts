// package-create-checklist.md §1–§3, §5–§7 and trek-access-checklist.md §1–§2.
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../utils/prisma.js", () => ({ prisma: {} }));
vi.mock("../repositories/package.repository.js");
vi.mock("../repositories/master-trek.repository.js");
vi.mock("../repositories/location.repository.js");
vi.mock("../repositories/auth.repository.js", () => ({ findById: vi.fn(async () => ({ role: "VENDOR" })) }));
vi.mock("../repositories/team.repository.js", () => ({ findTeamMember: vi.fn(async () => null) }));

const Repo = await import("../repositories/package.repository.js");
const Service = await import("./package.service.js");
const { UpdatePackageBasicsSchema } = await import("../validators/package.validator.js");

const draft = (extra: Record<string, unknown> = {}) => ({
  id: "p1", createdByUserId: "v1", teamId: null, masterTrekId: "t1", routeId: null, status: "DRAFT",
  itineraryType: "MULTI_DAY", title: "Hampta Pass", description: "A guided crossing", locationId: "STATE:HP", durationDays: 4, difficulty: "MODERATE", publishedAt: null,
  galleryImages: ["a", "b", "c", "d", "e"], inclusions: ["Meals"], exclusions: [], packingList: ["Boots"],
  fitnessAndExperienceRequirement: "Jog 5 km", itineraryDays: [{ id: "d1" }], schedules: [],
  defaultPricePaise: null, defaultGroupSize: null,
  ascentDistanceKm: null, ascentTime: null, descentDistanceKm: null, descentTime: null,
  ...extra,
});

const vendor = (vendorType: string, role = "VENDOR") =>
  ({ id: "v1", name: "Asha", avatarUrl: null, role, vendorProfile: { vendorType, verificationStatus: "APPROVED" } });

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(Repo.findPackageItineraryImageUrls).mockResolvedValue([]);
  vi.mocked(Repo.findMasterTrekRouteImageUrls).mockResolvedValue([]);
  vi.mocked(Repo.findPackageItineraryItems).mockResolvedValue([]);
  vi.mocked(Repo.getVendorActiveTeamsForPackageCreation).mockResolvedValue([]);
  vi.mocked(Repo.createPackage).mockResolvedValue({ id: "p1" } as never);
});

describe("trek access on create", () => {
  const trek = (difficulty: string) => ({ id: "t1", difficulty }) as never;

  it("refuses experience roles", async () => {
    vi.mocked(Repo.findMasterTrekById).mockResolvedValue(trek("EASY"));
    vi.mocked(Repo.getVendorPackageCreationProfile).mockResolvedValue(vendor("EXPERIENCE_ORGANIZER") as never);
    await expect(Service.createPackageService("v1", { masterTrekId: "t1" } as never)).rejects.toMatchObject({
      statusCode: 403,
      message: "Trek packages are for Local Trail Guides, Trek Leaders and Mountaineers",
    });
  });

  it("lets a Trek Leader create a Moderate trek package but not a Difficult one", async () => {
    vi.mocked(Repo.getVendorPackageCreationProfile).mockResolvedValue(vendor("TREK_LEADER") as never);
    vi.mocked(Repo.findMasterTrekById).mockResolvedValue(trek("MODERATE"));
    await expect(Service.createPackageService("v1", { masterTrekId: "t1" } as never)).resolves.toBeDefined();
    vi.mocked(Repo.findMasterTrekById).mockResolvedValue(trek("DIFFICULT"));
    await expect(Service.createPackageService("v1", { masterTrekId: "t1" } as never)).rejects.toMatchObject({ statusCode: 403 });
  });

  it("lets staff create on any trek", async () => {
    vi.mocked(Repo.findMasterTrekById).mockResolvedValue(trek("PRO"));
    vi.mocked(Repo.getVendorPackageCreationProfile).mockResolvedValue({ ...vendor("ACTIVITY_HOST", "ADMIN"), vendorProfile: null } as never);
    await expect(Service.createPackageService("admin", { masterTrekId: "t1" } as never)).resolves.toBeDefined();
  });

  it("gives experience roles no individual context, and staff a PRO one", async () => {
    vi.mocked(Repo.getVendorPackageCreationProfile).mockResolvedValue(vendor("CAMP_OPERATOR") as never);
    await expect(Service.getPackageCreationContextsService("v1")).resolves.toEqual([]);

    vi.mocked(Repo.getVendorPackageCreationProfile).mockResolvedValue({ ...vendor("", "ADMIN"), vendorProfile: null } as never);
    await expect(Service.getPackageCreationContextsService("admin")).resolves.toMatchObject([
      { type: "INDIVIDUAL", vendorType: null, maxDifficulty: "PRO" },
    ]);
  });
});

describe("difficulty is the trek's", () => {
  it("is not accepted on basics", () => {
    expect(UpdatePackageBasicsSchema.parse({ difficulty: "EASY", title: "x" })).not.toHaveProperty("difficulty");
  });

  it("GET /{id} returns the trek's difficulty and what publish still needs", async () => {
    vi.mocked(Repo.findPackageForOwner).mockResolvedValue({
      ...draft({ difficulty: "EASY", galleryImages: [] }),
      defaultPricePaise: 1650000, defaultGroupSize: 12, route: null, _count: { schedules: 0 },
      masterTrek: { id: "t1", difficulty: "MODERATE" },
    } as never);
    const result = await Service.getPackageForOwnerService("v1", "p1");
    expect(result).toMatchObject({ difficulty: "MODERATE", defaultPrice: 16500, defaultGroupSize: 12, scheduleCount: 0 });
    expect(result.missingForPublish).toEqual(["at least 5 gallery photos"]);
  });

  it("GET /{id} is for editors only", async () => {
    vi.mocked(Repo.findPackageForOwner).mockResolvedValue({ ...draft(), createdByUserId: "other", _count: { schedules: 0 }, masterTrek: {} } as never);
    await expect(Service.getPackageForOwnerService("v1", "p1")).rejects.toMatchObject({ statusCode: 403 });
  });
});

describe("itinerary", () => {
  it("can start from scratch, and the duration follows the days", async () => {
    vi.mocked(Repo.findPackageById).mockResolvedValue(draft() as never);
    vi.mocked(Repo.countPackageItineraryDays).mockResolvedValue(0);
    vi.mocked(Repo.createPackageItinerary).mockResolvedValue({ id: "p1", routeId: null, itineraryDays: [] } as never);
    const days = [
      { dayNumber: 1, title: "One", description: "", distanceKm: 5, altitude: 3000 },
      { dayNumber: 2, title: "Two", description: "", distanceKm: 6, altitude: 3500 },
    ];
    const result = await Service.createPackageItineraryService("v1", "p1", { days } as never);
    expect(Repo.findRouteForMasterTrek).not.toHaveBeenCalled();
    expect(Repo.createPackageItinerary).toHaveBeenCalledWith("p1", undefined, "MULTI_DAY", days.map((d) => ({ ...d, imageUrls: [] })), {});
    expect(result.routeId).toBeNull();
  });

  it("updates the duration when a day is added", async () => {
    vi.mocked(Repo.findPackageById).mockResolvedValue(draft() as never);
    vi.mocked(Repo.findPackageItineraryDayByNumber).mockResolvedValue(null);
    vi.mocked(Repo.addPackageItineraryDay).mockResolvedValue({ id: "d2" } as never);
    await Service.addPackageItineraryDayService("v1", "p1", { dayNumber: 2, title: "Two" } as never);
    expect(Repo.syncPackageDurationDays).toHaveBeenCalledWith("p1", "MULTI_DAY");
  });
});

describe("departures use the package defaults", () => {
  const dates = { startDate: new Date(Date.now() + 86_400_000 * 30), endDate: new Date(Date.now() + 86_400_000 * 34) };

  it("fills price, seats and minimum from the package", async () => {
    vi.mocked(Repo.findPackageById).mockResolvedValue(draft({ defaultPricePaise: 1650000, defaultGroupSize: 12 }) as never);
    await Service.createPackageScheduleService("v1", "p1", dates as never);
    expect(Repo.createPackageSchedule).toHaveBeenCalledWith("p1", expect.objectContaining({
      price: 16500, maxParticipants: 12, minParticipants: 1,
    }));
  });

  it("needs a group size from the request or the package", async () => {
    vi.mocked(Repo.findPackageById).mockResolvedValue(draft({ defaultPricePaise: 1650000 }) as never);
    await expect(Service.createPackageScheduleService("v1", "p1", dates as never)).rejects.toMatchObject({ statusCode: 400 });
  });
});

describe("publish", () => {
  it("doesn't need a departure", async () => {
    vi.mocked(Repo.findPackageForPublish).mockResolvedValue(draft() as never);
    vi.mocked(Repo.publishPackage).mockResolvedValue({ id: "p1", status: "PUBLISHED" } as never);
    await expect(Service.publishPackageService("v1", "p1")).resolves.toMatchObject({ status: "PUBLISHED" });
  });

  it("needs the inclusions step and 5 photos", async () => {
    vi.mocked(Repo.findPackageForPublish).mockResolvedValue(
      draft({ galleryImages: ["a"], inclusions: [], packingList: [], fitnessAndExperienceRequirement: null }) as never,
    );
    await expect(Service.publishPackageService("v1", "p1")).rejects.toMatchObject({
      statusCode: 400,
      message: "Complete these before publishing: at least 5 gallery photos, inclusions or exclusions, packing list, fitness and experience requirement",
    });
  });
});

// package-create-checklist.md §4 and master-trek-routes-checklist.md §2.
describe("single-day itineraries", () => {
  const stops = [
    { dayNumber: 1, time: "06:00", title: "Start at the base", description: "", distanceKm: 1, altitude: 2000 },
    { dayNumber: 2, time: "09:30", title: "Summit", description: "", distanceKm: 4, altitude: 3200 },
  ];

  beforeEach(() => {
    vi.mocked(Repo.findPackageById).mockResolvedValue(draft() as never);
    vi.mocked(Repo.countPackageItineraryDays).mockResolvedValue(0);
    vi.mocked(Repo.createPackageItinerary).mockResolvedValue({ id: "p1", routeId: null, itineraryDays: [] } as never);
  });

  it("stores timed stops on a single-day package", async () => {
    const result = await Service.createPackageItineraryService("v1", "p1", { itineraryType: "SINGLE_DAY", days: stops } as never);
    expect(Repo.createPackageItinerary).toHaveBeenCalledWith("p1", undefined, "SINGLE_DAY", expect.any(Array), {});
    expect(result.itineraryType).toBe("SINGLE_DAY");
  });

  it("defaults to the route's type, which the vendor may override", async () => {
    vi.mocked(Repo.findRouteForMasterTrek).mockResolvedValue({ id: "r1", itineraryType: "SINGLE_DAY" } as never);
    await Service.createPackageItineraryService("v1", "p1", { routeId: "r1", days: stops } as never);
    expect(vi.mocked(Repo.createPackageItinerary).mock.calls[0]![2]).toBe("SINGLE_DAY");

    const days = stops.map(({ time: _time, ...day }) => day);
    await Service.createPackageItineraryService("v1", "p1", { routeId: "r1", itineraryType: "MULTI_DAY", days } as never);
    expect(vi.mocked(Repo.createPackageItinerary).mock.calls[1]![2]).toBe("MULTI_DAY");
  });

  it("needs a time on every stop, in order", async () => {
    await expect(Service.createPackageItineraryService("v1", "p1", {
      itineraryType: "SINGLE_DAY", days: [stops[0], { ...stops[1], time: undefined }],
    } as never)).rejects.toMatchObject({ statusCode: 400 });
    await expect(Service.createPackageItineraryService("v1", "p1", {
      itineraryType: "SINGLE_DAY", days: [stops[0], { ...stops[1], time: "05:00" }],
    } as never)).rejects.toMatchObject({ statusCode: 400 });
  });

  it("refuses times on a multi-day itinerary", async () => {
    await expect(Service.createPackageItineraryService("v1", "p1", { days: stops } as never))
      .rejects.toMatchObject({ statusCode: 400 });
  });
});
