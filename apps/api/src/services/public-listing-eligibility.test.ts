// team-accounts-checklist.md §6: every public package list says when a team is not taking bookings.
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../utils/prisma.js", () => ({ prisma: {} }));
vi.mock("../lib/email.service.js", () => ({ notifyStaff: vi.fn(), sendNotice: vi.fn(), sendVendorOnboardingInvitationEmail: vi.fn() }));
vi.mock("../repositories/package.repository.js");
vi.mock("../repositories/location.repository.js");
vi.mock("../repositories/master-trek.repository.js");
vi.mock("../repositories/team.repository.js");
vi.mock("../repositories/vendor.repository.js");
vi.mock("../repositories/guide-profile.repository.js", () => ({
  findGuideProfileData: async () => ({ certifications: [], badges: [], vendorProfile: null, reviews: [] }),
}));
vi.mock("./booking-stats.service.js", async (orig) => ({
  ...(await orig<object>()),
  getBookingCounts: vi.fn(async () => ({ byPackage: new Map(), byTrek: new Map() })),
}));

const Packages = await import("../repositories/package.repository.js");
const Locations = await import("../repositories/master-trek.repository.js");
const Teams = await import("../repositories/team.repository.js");
const Vendors = await import("../repositories/vendor.repository.js");
const Service = await import("./package.service.js");
const { getTeamPublicProfileService } = await import("./team.service.js");
const { getVendorPublicProfileService } = await import("./vendor.service.js");

const day = (iso: string) => new Date(`${iso}T00:00:00Z`);
const departure = (id: string, start: string, price = 9000) => ({
  id, startDate: day(start), endDate: day(start), price, adultPrice: null, childPrice: null, currency: "INR", availableSeats: 9, maxParticipants: 20,
});
const teamPackage = {
  id: "p1", title: "Summit", teamId: "t1", galleryImages: [], location: null, difficulty: "PRO", reviews: [], tags: [],
  itineraryDays: [], createdBy: { id: "u1", name: "Guide", avatarUrl: null, vendorProfile: null },
  masterTrek: { id: "m1", slug: "summit", name: "Summit", difficulty: "PRO", locationId: null, coverImageUrl: null },
  schedules: [departure("s1", "2027-01-20", 9000), departure("s2", "2027-06-30", 8000), departure("s3", "2027-09-02", 5000)],
};
const blocked = { takingBookings: false, bookingBlockReason: "Needs an approved Mountaineer" };

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(Teams.findTeamsMemberRoles).mockResolvedValue(new Map([["t1", ["TREK_LEADER"]]]) as never);
  vi.mocked(Locations.findLocationById).mockResolvedValue({ id: "l1" } as never);
});

describe("public package lists", () => {
  it("search", async () => {
    vi.mocked(Packages.searchPublicPackages).mockResolvedValue({ packages: [teamPackage], total: 1 } as never);
    const { items } = await Service.searchPublicPackagesService({ page: 1, limit: 20 } as never);
    expect(items[0]).toMatchObject(blocked);
  });

  it("location page", async () => {
    vi.mocked(Packages.findPublicPackagesByLocationIds).mockResolvedValue({ packages: [teamPackage], total: 1 } as never);
    const { items } = await Service.getPackagesByLocationService("l1", { page: 1, limit: 20 } as never);
    expect(items[0]).toMatchObject(blocked);
  });

  it("upcoming departures, with an almost-full flag", async () => {
    vi.mocked(Packages.findUpcomingDepartures).mockResolvedValue([
      { ...departure("s1", "2027-01-20"), availableSeats: 5, package: teamPackage },
      { ...departure("s2", "2027-01-21"), availableSeats: 6, package: { ...teamPackage, id: "p2", teamId: null } },
    ] as never);
    const { items } = await Service.getUpcomingDeparturesService({ limit: 20 } as never);
    expect(items[0]).toMatchObject({ ...blocked, almostFull: true });
    expect(items[1]).toMatchObject({ takingBookings: true, almostFull: false });
  });

  it("team profile", async () => {
    vi.mocked(Teams.findTeamPublicProfileById).mockResolvedValue({ id: "t1", packages: [{ id: "p1", title: "Summit", masterTrek: { difficulty: "PRO" } }] } as never);
    const { packages } = await getTeamPublicProfileService("t1");
    expect(packages[0]).toEqual({ id: "p1", title: "Summit", ...blocked });
  });

  it("vendor profile", async () => {
    vi.mocked(Vendors.findVendorPublicProfileById).mockResolvedValue({
      id: "v1", packages: [{ id: "p1", teamId: "t1", trek: { name: "Summit", difficulty: "PRO" } }],
    } as never);
    const { packages } = await getVendorPublicProfileService("v1");
    expect(packages[0]).toMatchObject(blocked);
    expect(packages[0]).not.toHaveProperty("teamId");
  });
});

describe("public detail departures", () => {
  beforeEach(() => vi.mocked(Packages.findPublicPackageDetail).mockResolvedValue(teamPackage as never));

  it("returns every departure by default, as the website expects today", async () => {
    const detail = await Service.getPublicPackageDetailService("p1");
    expect(detail.schedules).toHaveLength(3);
    expect(detail.nextFrom).toBeNull();
  });

  it("returns the asked months from the first departure, priced over all of them", async () => {
    const detail = await Service.getPublicPackageDetailService("p1", 6);
    expect(detail.schedules.map(({ id }) => id)).toEqual(["s1", "s2"]);
    expect(detail.nextFrom).toBe("2027-09-01");
    expect(detail.startingPrice).toBe(5000);
  });
});
