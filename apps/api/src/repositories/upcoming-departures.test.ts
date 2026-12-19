// upcoming-departures-checklist.md §5: popular = confirmed bookings on departures in the next 60 days, then date.
import { beforeEach, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  packageSchedule: { groupBy: vi.fn(), findMany: vi.fn() },
  packageBooking: { groupBy: vi.fn() },
}));
vi.mock("../utils/prisma.js", () => ({ prisma: db }));
const { findUpcomingDepartures } = await import("./package.repository.js");

const day = (n: number) => new Date(Date.UTC(2027, 0, n));
const groups = ["a", "b", "c"].map((packageId, i) => ({ packageId, _min: { startDate: day(i + 1) } }));

beforeEach(() => {
  vi.resetAllMocks();
  db.packageSchedule.groupBy.mockResolvedValue(groups);
  db.packageBooking.groupBy.mockResolvedValue([{ scheduleId: "c1", _count: { _all: 4 } }, { scheduleId: "b1", _count: { _all: 2 } }, { scheduleId: "b2", _count: { _all: 2 } }]);
  db.packageSchedule.findMany.mockImplementation(async ({ where }) => where.id
    ? [{ id: "c1", packageId: "c", package: { masterTrekId: "m" } }, { id: "b1", packageId: "b", package: { masterTrekId: "m" } }, { id: "b2", packageId: "b", package: { masterTrekId: "m" } }]
    : where.OR.map(({ packageId, startDate }: { packageId: string; startDate: Date }) => ({ id: packageId + "-next", startDate, package: { id: packageId } }))
      .sort((x: { startDate: Date }, y: { startDate: Date }) => +x.startDate - +y.startDate));
});

const order = async (query: object) => (await findUpcomingDepartures(query as never)).map((row) => row.package.id);

it("lists the soonest first by default without counting bookings", async () => {
  expect(await order({ limit: 5 })).toEqual(["a", "b", "c"]);
  expect(db.packageBooking.groupBy).not.toHaveBeenCalled();
});

it("leaves out departures that staff may cancel", async () => {
  await order({ limit: 5 });
  expect(db.packageSchedule.groupBy.mock.calls[0]![0].where.cancellationRequests).toEqual({ none: { status: "PENDING" } });
});

it("popular ranks by bookings, then by date", async () => {
  expect(await order({ limit: 5, sort: "popular" })).toEqual(["b", "c", "a"]);
  const { where } = db.packageBooking.groupBy.mock.calls[0]![0];
  expect(where.status).toBe("CONFIRMED");
  const { gte, lte } = where.schedule.startDate;
  expect((lte - gte) / 86_400_000).toBe(60);
});

it("popular continues after the cursor's package and reads one row more than the page", async () => {
  expect(await order({ limit: 1, sort: "popular", cursor: { key: day(2).toISOString(), id: "b" } })).toEqual(["c", "a"]);
  expect(await order({ limit: 1, sort: "popular" })).toEqual(["b", "c"]);
});
