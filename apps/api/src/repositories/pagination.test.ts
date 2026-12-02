import { beforeEach, describe, expect, it, vi } from "vitest";

const findMany = vi.fn(async () => []);
const passthrough = vi.fn(async () => 0);

vi.mock("../utils/prisma.js", () => ({
  prisma: {
    review: { findMany },
    packageBooking: { findMany, count: passthrough, aggregate: vi.fn(async () => ({ _sum: {} })) },
    payment: { aggregate: vi.fn(async () => ({ _sum: { amountPaise: 0 } })) },
    packageSchedule: { count: passthrough },
  },
}));

const { findReviewsByPackageId } = await import("./review.repository.js");
const { getTeamBookingsData } = await import("./team.repository.js");

beforeEach(() => findMany.mockClear());

describe("review pagination (#77)", () => {
  it("uses page-based skip and filters by rating", async () => {
    await findReviewsByPackageId("p1", 10, 3, 4);

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { packageId: "p1", rating: 4 },
        take: 11,
        skip: 20,
      }),
    );
  });

  it("omits rating filter when not given", async () => {
    await findReviewsByPackageId("p1", 10, 1);

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { packageId: "p1" }, skip: 0 }),
    );
  });
});

describe("team bookings pagination (#39)", () => {
  it("uses page-based skip and departure date range", async () => {
    await getTeamBookingsData(
      "t1",
      { page: 2, limit: 20, dateFrom: "2026-12-01", dateTo: "2026-12-31" },
      new Date("2026-11-01"),
    ).catch(() => undefined);

    const args = (findMany.mock.calls as unknown as Array<[Record<string, any>]>)
      .map(([a]) => a)
      .find((a) => a.take === 21);

    expect(args).toBeDefined();
    expect(args!.skip).toBe(20);
    expect(args!.where.schedule.startDate).toEqual({
      gte: new Date("2026-12-01"),
      lte: new Date("2026-12-31"),
    });
    expect(args!.where.schedule.package).toEqual({ teamId: "t1" });
  });
});
