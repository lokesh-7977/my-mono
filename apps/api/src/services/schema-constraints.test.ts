/** Requests that the database constraints would refuse are refused up front. */
import { Prisma } from "@mono/database";
import { beforeEach, describe, expect, it, vi } from "vitest";

const activityUpsert = vi.fn();
vi.mock("../utils/prisma.js", () => ({ prisma: { activity: { upsert: activityUpsert } } }));
vi.mock("../lib/email.service.js", () => ({ sendVendorOnboardingInvitationEmail: vi.fn() }));
vi.mock("../repositories/package.repository.js");
vi.mock("../repositories/team.repository.js");
vi.mock("../repositories/location.repository.js");

const PackageRepo = await import("../repositories/package.repository.js");
const TeamRepo = await import("../repositories/team.repository.js");
const LocationRepo = await import("../repositories/location.repository.js");
const { createActivity } = await import("../repositories/master-trek.repository.js");
const { updatePackageItineraryDayService } = await import("./package.service.js");
const { updateTeamService } = await import("./team.service.js");
const { CreatePackageItinerarySchema } = await import("../validators/package.validator.js");
const { TrekRouteInputSchema } = await import("../validators/master-trek.validator.js");

beforeEach(() => {
  vi.resetAllMocks();
});

describe("updatePackageItineraryDayService", () => {
  beforeEach(() => {
    vi.mocked(PackageRepo.findPackageById).mockResolvedValue({ id: "p1", createdByUserId: "u1", itineraryType: "MULTI_DAY" } as never);
    vi.mocked(PackageRepo.findPackageItineraryDay).mockResolvedValue({ id: "d1", dayNumber: 1 } as never);
    vi.mocked(PackageRepo.findPackageItineraryItems).mockResolvedValue([{ id: "d1", dayNumber: 1, time: null }]);
  });

  it("409s when another day already has that number", async () => {
    vi.mocked(PackageRepo.findPackageItineraryDayByNumber).mockResolvedValue({ id: "d2", dayNumber: 2 });
    await expect(
      updatePackageItineraryDayService("u1", "p1", "d1", { dayNumber: 2 }),
    ).rejects.toMatchObject({ statusCode: 409 });
    expect(PackageRepo.updatePackageItineraryDay).not.toHaveBeenCalled();
  });

  it("lets a day keep its own number", async () => {
    vi.mocked(PackageRepo.findPackageItineraryDayByNumber).mockResolvedValue({ id: "d1", dayNumber: 1 });
    await updatePackageItineraryDayService("u1", "p1", "d1", { dayNumber: 1, title: "New" });
    expect(PackageRepo.updatePackageItineraryDay).toHaveBeenCalled();
  });
});

describe("duplicate day numbers in one request", () => {
  const day = (dayNumber: number) => ({
    dayNumber,
    title: "T",
    description: "D",
    startLocation: "A",
    endLocation: "B",
    distanceKm: 1,
    duration: "1 h",
    altitude: 1,
    imageUrls: [],
    activities: [],
  });

  it.each([
    ["package itinerary", CreatePackageItinerarySchema, (days: unknown[]) => ({ routeId: "r1", days })],
    ["trek route", TrekRouteInputSchema, (itineraryDays: unknown[]) => ({ name: "Standard", itineraryDays })],
  ])("are rejected for a %s", (_name, schema, body) => {
    expect(schema.safeParse(body([day(1), day(2)])).error).toBeUndefined();

    const error = schema.safeParse(body([day(1), day(1)])).error;
    expect(error?.issues.map((issue) => issue.message)).toEqual(["Day numbers must be unique"]);
  });
});

describe("updateTeamService", () => {
  beforeEach(() => {
    vi.mocked(TeamRepo.findTeamById).mockResolvedValue({ id: "t1" } as never);
    vi.mocked(TeamRepo.findTeamMember).mockResolvedValue({ role: "OWNER", status: "ACTIVE" } as never);
  });

  it("404s when the location does not exist", async () => {
    vi.mocked(LocationRepo.findLocationByIdRepo).mockResolvedValue(null);
    await expect(updateTeamService("u1", "t1", { locationId: "GONE" })).rejects.toMatchObject({
      statusCode: 404,
    });
    expect(TeamRepo.updateTeam).not.toHaveBeenCalled();
  });

  it("saves a location that exists", async () => {
    vi.mocked(LocationRepo.findLocationByIdRepo).mockResolvedValue({ id: "L1" } as never);
    await updateTeamService("u1", "t1", { locationId: "L1" });
    expect(TeamRepo.updateTeam).toHaveBeenCalledWith("t1", { locationId: "L1" });
  });
});

describe("createActivity", () => {
  it("only writes fields the Activity model has", async () => {
    await createActivity("a1", "Camping");
    const written = Object.keys(activityUpsert.mock.calls[0]![0].create);
    expect(Object.keys(Prisma.ActivityScalarFieldEnum)).toEqual(expect.arrayContaining(written));
  });
});
