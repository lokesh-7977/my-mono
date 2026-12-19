/** apps/docs/checklists/done/master-trek/popular-treks-checklist.md */
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../utils/prisma.js", () => ({ prisma: {} }));
vi.mock("../repositories/trek-card.repository.js");
vi.mock("../repositories/booking-stats.repository.js");

const CardRepo = await import("../repositories/trek-card.repository.js");
const StatsRepo = await import("../repositories/booking-stats.repository.js");
const { invalidateBookingCounts, rollUpBookings, getBookingCounts, POPULAR_WINDOW_DAYS, POPULAR_MIN_BOOKINGS } = await import("./booking-stats.service.js");
const { getPopularTreksService } = await import("./trek-card.service.js");

const row = (id: string) => ({
  id,
  slug: id,
  name: id,
  coverImageUrl: null,
  difficulty: "EASY",
  durationDays: 3,
  distanceKm: 10,
  maxAltitude: 3000,
  isFeatured: false,
  featuredRank: null,
  featuredUpdatedAt: null,
  createdAt: new Date(),
  location: null,
  packages: [],
});

beforeEach(() => vi.resetAllMocks());

describe("rollUpBookings", () => {
  it("sums schedule counts per package and per trek, across vendors", () => {
    const result = rollUpBookings(
      [
        { scheduleId: "s1", count: 2 },
        { scheduleId: "s2", count: 3 },
        { scheduleId: "s3", count: 4 },
      ],
      [
        { id: "s1", packageId: "vendorA-pkg", masterTrekId: "hampta" },
        { id: "s2", packageId: "vendorA-pkg", masterTrekId: "hampta" },
        { id: "s3", packageId: "vendorB-pkg", masterTrekId: "hampta" },
      ],
    );

    expect(result.byPackage.get("vendorA-pkg")).toBe(5);
    expect(result.byPackage.get("vendorB-pkg")).toBe(4);
    expect(result.byTrek.get("hampta")).toBe(9);
  });

  it("ignores schedules it cannot place", () => {
    const result = rollUpBookings([{ scheduleId: "gone", count: 7 }], []);
    expect(result.byTrek.size).toBe(0);
  });
});

describe("getBookingCounts", () => {
  it("counts CONFIRMED and COMPLETED bookings from the last 90 days", async () => {
    vi.mocked(StatsRepo.countBookingsBySchedule).mockResolvedValue([] as never);
    vi.mocked(StatsRepo.findSchedulesWithTrek).mockResolvedValue([] as never);
    const now = new Date("2026-12-01T00:00:00Z");

    await getBookingCounts(now);

    expect(POPULAR_WINDOW_DAYS).toBe(90);
    expect(StatsRepo.countBookingsBySchedule).toHaveBeenCalledWith(
      ["CONFIRMED", "COMPLETED"],
      new Date("2026-09-02T00:00:00Z"),
    );
  });
});

describe("getPopularTreksService", () => {
  beforeEach(() => {
  invalidateBookingCounts();
    vi.mocked(StatsRepo.countBookingsBySchedule).mockResolvedValue([
      { scheduleId: "a1", count: 10 },
      { scheduleId: "b1", count: 4 },
      { scheduleId: "c1", count: 2 },
    ] as never);
    vi.mocked(StatsRepo.findSchedulesWithTrek).mockResolvedValue([
      { id: "a1", packageId: "pa", masterTrekId: "a" },
      { id: "b1", packageId: "pb", masterTrekId: "b" },
      { id: "c1", packageId: "pc", masterTrekId: "c" },
    ] as never);
    vi.mocked(CardRepo.findTrekCardRowsByIds).mockImplementation(async (ids: string[]) => [...ids].reverse().map(row) as never);
  });

  it("returns treks with at least 3 bookings, most booked first, with their count", async () => {
    expect(POPULAR_MIN_BOOKINGS).toBe(3);

    const cards = await getPopularTreksService(8);

    expect(cards.map((c) => [c.id, c.bookingCount])).toEqual([["a", 10], ["b", 4]]);
    expect(CardRepo.findTrekCardRowsByIds).toHaveBeenCalledWith(["a", "b"]);
  });

  it("respects the limit", async () => {
    const cards = await getPopularTreksService(1);
    expect(cards.map((c) => c.id)).toEqual(["a"]);
  });

  it("returns an empty list when nothing qualifies yet", async () => {
    vi.mocked(StatsRepo.countBookingsBySchedule).mockResolvedValue([] as never);
    expect(await getPopularTreksService(8)).toEqual([]);
    expect(CardRepo.findTrekCardRowsByIds).not.toHaveBeenCalled();
  });
});
