// my-activities-checklist.md §2, §5: closing a package for good, and what saving the calendar returns.
import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  package: { findUnique: vi.fn(), updateMany: vi.fn() },
  packageSchedule: { findMany: vi.fn(), createMany: vi.fn(), updateMany: vi.fn() },
  packageBooking: { count: vi.fn(), findMany: vi.fn() },
  departureCancellationRequest: { findMany: vi.fn() },
}));
vi.mock("../utils/prisma.js", () => ({ prisma: { ...db, $transaction: (run: (tx: typeof db) => unknown) => run(db) } }));
vi.mock("./package-access.service.js", () => ({ assertCanEditPackage: vi.fn(), canEditPackage: vi.fn() }));
vi.mock("./team-booking-eligibility.service.js", () => ({ assertPackageTakingBookings: vi.fn(), bookingEligibilityFor: vi.fn(), teamBookingEligibility: vi.fn() }));
const { closePackageService, saveSchedulesService } = await import("./package-bulk.service.js");
const { SaveSchedulesSchema } = await import("../validators/package-bulk.validator.js");

const DAY = 86_400_000;
const start = (days: number) => new Date(Math.floor(Date.now() / DAY) * DAY + days * DAY);
const pkg = { id: "p1", createdByUserId: "u1", teamId: null, status: "PUBLISHED", participants: "ADULTS_ONLY", updatedAt: new Date() };
const saved = (id: string, days: number, change: object = {}) => ({
  id, packageId: "p1", status: "OPEN", startDate: start(days), endDate: start(days + 1), bookingStartDate: null, bookingEndDate: null,
  price: 900, adultPrice: null, childPrice: null, minParticipants: 1, maxParticipants: 20, availableSeats: 0, currency: "INR", updatedAt: new Date(), ...change,
});

beforeEach(() => {
  vi.resetAllMocks();
  db.package.findUnique.mockResolvedValue(pkg);
  db.package.updateMany.mockResolvedValue({ count: 1 });
  db.packageSchedule.updateMany.mockResolvedValue({ count: 1 });
  db.packageBooking.findMany.mockResolvedValue([]);
  db.departureCancellationRequest.findMany.mockResolvedValue([]);
});

describe("closePackageService", () => {
  it("closes a published package and cancels its empty upcoming departures", async () => {
    await expect(closePackageService("u1", "p1")).resolves.toMatchObject({ id: "p1", status: "CANCELLED" });
    expect(db.packageSchedule.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ packageId: "p1", status: { notIn: ["CANCELLED", "COMPLETED"] }, startDate: { gt: expect.any(Date) } }),
      data: expect.objectContaining({ status: "CANCELLED" }),
    }));
  });

  it("refuses while someone holds a place on a departure that has not ended", async () => {
    db.packageBooking.count.mockResolvedValue(1);
    await expect(closePackageService("u1", "p1")).rejects.toMatchObject({ statusCode: 409 });
    expect(db.packageSchedule.updateMany).not.toHaveBeenCalled();
  });

  it.each(["DRAFT", "CANCELLED"])("refuses a %s package", async (status) => {
    db.package.findUnique.mockResolvedValue({ ...pkg, status });
    await expect(closePackageService("u1", "p1")).rejects.toMatchObject({ statusCode: 409 });
  });
});

describe("saveSchedulesService", () => {
  const save = (input: object) => saveSchedulesService("u1", "p1", SaveSchedulesSchema.parse(input));
  const row = (id: string, rows: { id: string }[]) => rows.find((entry) => entry.id === id);

  it("returns every departure the way GET /schedules does", async () => {
    db.packageSchedule.findMany.mockResolvedValue([saved("s1", 10), saved("s2", 12, { availableSeats: 3 })]);
    db.packageBooking.findMany.mockResolvedValue([{ scheduleId: "s1", status: "PENDING", payments: [{ amountPaise: 90000 }] }]);
    db.departureCancellationRequest.findMany.mockResolvedValue([{ id: "r1", scheduleId: "s1", status: "PENDING", reason: "Landslide", reviewNote: null, createdAt: new Date() }]);
    const rows = await save({ update: [{ id: "s2", price: 1000 }] });
    expect(row("s1", rows)).toMatchObject({ displayStatus: "SOLD_OUT", unpaidBookings: 1, revenue: 900, cancellationRequest: { id: "r1", status: "PENDING" } });
    expect(row("s2", rows)).toMatchObject({ displayStatus: "AVAILABLE", unpaidBookings: 0, revenue: 0, cancellationRequest: null });
  });

  it("moves the seats left with the group size, and leaves them alone for a price", async () => {
    db.packageSchedule.findMany.mockResolvedValue([saved("s1", 10), saved("s2", 12, { availableSeats: 8 }), saved("s3", 14)]);
    await save({ update: [{ id: "s1", maxParticipants: 22 }, { id: "s2", maxParticipants: 12 }, { id: "s3", price: 1000 }] });
    expect(db.packageSchedule.updateMany.mock.calls.map(([{ data }]) => data.availableSeats)).toEqual([{ increment: 2 }, { increment: -8 }, { increment: 0 }]);
    expect(db.packageSchedule.updateMany.mock.calls[1]![0].where.availableSeats).toEqual({ gte: 8 });
  });

  it("names every failing entry and saves nothing", async () => {
    db.packageSchedule.findMany.mockResolvedValue([saved("s1", 10, { availableSeats: 8 }), saved("gone", 12, { status: "CANCELLED" }), saved("past", -2)]);
    const create = { startDate: start(10).toISOString(), endDate: start(11).toISOString(), price: 900, maxParticipants: 20 };
    await expect(save({ create: [create], update: [{ id: "s1", maxParticipants: 11 }, { id: "gone", price: 1 }, { id: "past", price: 1 }] })).rejects.toMatchObject({
      statusCode: 409,
      errors: expect.arrayContaining([
        { list: "create", index: 0, message: expect.stringContaining("already exists") },
        { list: "update", index: 0, message: expect.stringContaining("booked seats") },
        { list: "update", index: 1, message: expect.stringContaining("cancelled") },
        { list: "update", index: 2, message: expect.stringContaining("started") },
      ]),
    });
    expect(db.packageSchedule.createMany).not.toHaveBeenCalled();
    expect(db.packageSchedule.updateMany).not.toHaveBeenCalled();
  });

  it("a day whose departure was cancelled can be used again", async () => {
    db.packageSchedule.findMany.mockResolvedValue([saved("gone", 10, { status: "CANCELLED" })]);
    await save({ create: [{ startDate: start(10).toISOString(), endDate: start(11).toISOString(), price: 900, maxParticipants: 20 }] });
    expect(db.packageSchedule.createMany).toHaveBeenCalledOnce();
  });

  it("a closed package takes no departures", async () => {
    db.package.findUnique.mockResolvedValue({ ...pkg, status: "CANCELLED" });
    await expect(save({ update: [{ id: "s1", price: 1 }] })).rejects.toMatchObject({ statusCode: 409 });
  });
});
