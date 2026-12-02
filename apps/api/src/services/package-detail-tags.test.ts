/** Tags on the public package detail (package-tagging-checklist.md §4.3). */
import { describe, expect, it, vi } from "vitest";

vi.mock("../utils/prisma.js", () => ({ prisma: {} }));
vi.mock("../repositories/package.repository.js");
vi.mock("../repositories/location.repository.js");
vi.mock("../repositories/guide-profile.repository.js", () => ({
  findGuideProfileData: async () => ({ certifications: [], badges: [], vendorProfile: null, reviews: [] }),
}));
vi.mock("./booking-stats.service.js", async (orig) => ({
  ...(await orig<object>()),
  getBookingCounts: vi.fn(async () => ({ byPackage: new Map([["p1", 12], ["p2", 4]]), byTrek: new Map() })),
}));

const Repo = await import("../repositories/package.repository.js");
const { getPublicPackageDetailService } = await import("./package.service.js");

describe("public package detail tags", () => {
  it("returns the resolved, ordered tag list", async () => {
    vi.mocked(Repo.findPublicPackageDetail).mockResolvedValue({
      id: "p1",
      title: "Hampta Pass with Chandratal",
      durationDays: 5,
      publishedAt: new Date(Date.now() - 3 * 86_400_000),
      route: { name: "Route 1" },
      tags: [
        { slug: "camping", label: "Camping", kind: "VENDOR", isActive: true },
        { slug: "verified", label: "Verified", kind: "PLATFORM", isActive: true },
      ],
      reviews: [{ rating: 5 }, { rating: 4 }],
      location: null,
      galleryImages: [],
      itineraryDays: [],
      inclusions: [],
      exclusions: [],
      packingList: [],
      highlights: [],
      schedules: [{ availableSeats: 4, price: 9000, adultPrice: null, childPrice: null, currency: "INR", startDate: new Date(), endDate: new Date() }],
      createdBy: { id: "v1", name: "V", avatarUrl: null },
      masterTrek: { locationId: null, nearbyPlaces: [], activities: [], faqs: [], beginnerFriendly: true, howToReach: [] },
    } as never);

    const detail = await getPublicPackageDetailService("p1");

    expect(detail.tags).toEqual([
      { key: "verified", label: "Verified", source: "platform" },
      { key: "most-popular", label: "Most Popular", source: "computed" },
      { key: "new", label: "New", source: "computed" },
      { key: "almost-full", label: "Almost Full", source: "computed" },
      { key: "camping", label: "Camping", source: "vendor" },
      { key: "route", label: "Route 1", source: "derived" },
      { key: "beginner-friendly", label: "Beginner Friendly", source: "derived" },
      { key: "duration", label: "5 Days", source: "derived" },
    ]);
  });
});
