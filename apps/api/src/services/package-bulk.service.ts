import { normalizeSchedule } from "../utils/schedule-input.js";
import { uuidv7 } from "uuidv7";
import { z } from "zod";
import { prisma } from "../utils/prisma.js";
import { CustomError } from "../utils/custom-error.js";
import { itineraryDuration, itineraryProblems } from "../utils/itinerary-type.js";
import { toPaise, toRupees } from "../utils/money.js";
import { assertCanEditPackage } from "./package-access.service.js";
import { assertPackageTakingBookings } from "./team-booking-eligibility.service.js";
import { resolveImageField } from "./media-ownership.service.js";
import { findMasterTrekRouteImageUrls, withDepartureFigures } from "../repositories/package.repository.js";
import { scheduleDisplayStatus } from "../utils/schedule-status.js";
import { ReplaceItinerarySchema, SaveSchedulesSchema } from "../validators/package-bulk.validator.js";
import type { CreatePackageScheduleInput, UpdatePackageScheduleInput } from "../types/package.js";

export class CalendarError extends CustomError {
  constructor(public errors: { list: "create" | "update"; index: number; message: string }[], status = 400) {
    super("Calendar was not saved", status);
  }
}
export const replaceItineraryService = async (userId: string, packageId: string, input: z.infer<typeof ReplaceItinerarySchema>) => {
  const pkg = await prisma.package.findUnique({ where: { id: packageId }, include: { itineraryDays: true } });
  if (!pkg) throw new CustomError("Package not found", 404);
  await assertCanEditPackage(userId, pkg);
  const problems = itineraryProblems(input.itineraryType, input.days);
  if (problems.length) throw new CustomError(problems.join("; "), 400);
  const ids = input.days.flatMap(d => d.id ? [d.id] : []);
  if (new Set(ids).size !== ids.length || ids.some(id => !pkg.itineraryDays.some(d => d.id === id))) {
    throw new CustomError("Every day ID must be unique and belong to this package", 400);
  }
  if (input.routeId && !await prisma.trekRoute.findFirst({ where: { id: input.routeId, masterTrekId: pkg.masterTrekId } })) {
    throw new CustomError("Invalid route for this package", 400);
  }
  const reusable = [...pkg.itineraryDays.flatMap(d => d.imageUrls), ...await findMasterTrekRouteImageUrls(pkg.masterTrekId)];
  const days = await Promise.all(input.days.map(async ({ id, imageMediaIds, imageUrls, ...day }) => ({
    ...day, id: id ?? uuidv7(), packageId,
    time: day.time ?? null, startLocation: day.startLocation ?? null, endLocation: day.endLocation ?? null, duration: day.duration ?? null,
    imageUrls: await resolveImageField(userId, { urls: imageUrls, mediaIds: imageMediaIds }, "ITINERARY_IMAGE", reusable) ?? [],
  })));
  return prisma.$transaction(async tx => {
    const claim = await tx.package.updateMany({ where: { id: packageId, updatedAt: pkg.updatedAt }, data: { routeId: input.routeId ?? null, itineraryType: input.itineraryType, ...itineraryDuration(input.itineraryType, days.length), updatedAt: new Date() } });
    if (claim.count !== 1) throw new CustomError("Package changed; reload and retry", 409);
    // Recreate inside the transaction with the same IDs, allowing day-number swaps.
    await tx.packageItineraryDay.deleteMany({ where: { packageId } });
    await tx.packageItineraryDay.createMany({ data: days });
    return { packageId, routeId: input.routeId ?? null, itineraryType: input.itineraryType, days: await tx.packageItineraryDay.findMany({ where: { packageId }, orderBy: { dayNumber: "asc" } }) };
  }, { timeout: 30000 });
};

export const saveSchedulesService = async (userId: string, packageId: string, input: z.infer<typeof SaveSchedulesSchema>) => {
  const pkg = await prisma.package.findUnique({ where: { id: packageId }, select: { id: true, createdByUserId: true, teamId: true, status: true, participants: true, defaultAdultPricePaise: true, defaultChildPricePaise: true, defaultPricePaise: true, defaultGroupSize: true, updatedAt: true } });
  if (!pkg) throw new CustomError("Package not found", 404);
  await assertCanEditPackage(userId, pkg);
  if (pkg.status === "CANCELLED") throw new CustomError("This package is closed", 409);
  if (input.create.length) await assertPackageTakingBookings(packageId);
  const saved = await prisma.$transaction(async tx => {
    // Serialize calendar edits for a package, including competing creates on a day.
    const claim = await tx.package.updateMany({ where: { id: packageId, updatedAt: pkg.updatedAt }, data: { updatedAt: new Date() } });
    if (claim.count !== 1) throw new CustomError("Calendar changed; reload and retry", 409);
    const existing = await tx.packageSchedule.findMany({ where: { packageId } });
    const errors: CalendarError["errors"] = [];
    const creates: any[] = [], updates: { old: typeof existing[number]; data: ReturnType<typeof normalizeSchedule>; index: number }[] = [];
    const seen = new Set<string>();
    for (const [index, entry] of input.update.entries()) {
      try {
        const old = existing.find(s => s.id === entry.id);
        if (!old) throw new Error("Departure not found in this package");
        if (old.startDate <= new Date()) throw new Error("Departure has already started");
        if (seen.has(entry.id)) throw new Error("Duplicate departure ID");
        seen.add(entry.id);
        updates.push({ old, data: normalizeSchedule(entry, old, pkg), index });
      } catch (e) { errors.push({ list: "update", index, message: (e as Error).message }); }
    }
    for (const [index, entry] of input.create.entries()) {
      try { const data = normalizeSchedule(entry, undefined, pkg); creates.push({ ...data, id: uuidv7(), packageId, availableSeats: data.maxParticipants, status: "OPEN", publishedAt: new Date(), index }); }
      catch (e) { errors.push({ list: "create", index, message: (e as Error).message }); }
    }
    const day = (d: Date) => d.toISOString().slice(0, 10);
    const final = existing.filter(s => s.status !== "CANCELLED").map(s => ({ id: s.id, startDate: updates.find(u => u.old.id === s.id)?.data.startDate ?? s.startDate }));
    const allDays = [...final, ...creates];
    for (const c of creates) if (allDays.filter(s => day(s.startDate) === day(c.startDate)).length > 1) errors.push({ list: "create", index: c.index, message: "A live departure already exists on this day" });
    for (const u of updates) if (allDays.filter(s => day(s.startDate) === day(u.data.startDate)).length > 1) errors.push({ list: "update", index: u.index, message: "A live departure already exists on this day" });
    if (errors.length) throw new CalendarError(errors, errors.some(e => /started|cancelled|already exists/.test(e.message)) ? 409 : 400);
    if (creates.length) await tx.packageSchedule.createMany({ data: creates.map(({ index, ...data }) => data) });
    for (const { old, data, index } of updates) {
      const delta = data.maxParticipants - old.maxParticipants;
      const result = await tx.packageSchedule.updateMany({ where: { id: old.id, updatedAt: old.updatedAt, startDate: { gt: new Date() }, status: { notIn: ["CANCELLED", "COMPLETED"] }, availableSeats: { gte: Math.max(0, -delta) } }, data: { ...data, availableSeats: { increment: delta } } });
      if (result.count !== 1) throw new CalendarError([{ list: "update", index, message: "Departure was booked or changed; reload and retry" }], 409);
    }
    return tx.packageSchedule.findMany({ where: { packageId }, orderBy: [{ startDate: "asc" }, { id: "asc" }] });
  }, { timeout: 30000 });
  return (await withDepartureFigures(saved)).map(schedule => ({ ...schedule, displayStatus: scheduleDisplayStatus(schedule) }));
};

/**
 * Closes a package for good (my-activities-checklist.md §2). Deactivating is the
 * reversible way. Departures with bookings must run, or be cancelled through
 * staff, first; the empty ones still to come are cancelled here.
 */
export const closePackageService = async (userId: string, packageId: string) => {
  const pkg = await prisma.package.findUnique({ where: { id: packageId }, select: { id: true, createdByUserId: true, teamId: true, status: true, updatedAt: true } });
  if (!pkg) throw new CustomError("Package not found", 404);
  await assertCanEditPackage(userId, pkg);
  if (pkg.status === "DRAFT") throw new CustomError("Delete a draft instead of closing it", 409);
  if (pkg.status === "CANCELLED") throw new CustomError("Package is already closed", 409);
  return prisma.$transaction(async tx => {
    const now = new Date();
    if (await tx.packageBooking.count({ where: { status: { in: ["PENDING", "CONFIRMED"] }, schedule: { packageId, endDate: { gte: now } } } })) {
      throw new CustomError("This package has departures with bookings. Cancel them or wait until they end", 409);
    }
    const claim = await tx.package.updateMany({ where: { id: packageId, updatedAt: pkg.updatedAt }, data: { status: "CANCELLED", updatedAt: now } });
    if (claim.count !== 1) throw new CustomError("Package changed; reload and retry", 409);
    const { count } = await tx.packageSchedule.updateMany({
      where: { packageId, status: { notIn: ["CANCELLED", "COMPLETED"] }, startDate: { gt: now } },
      data: { status: "CANCELLED", cancelledAt: now, cancellationReason: "The package was closed" },
    });
    return { id: packageId, status: "CANCELLED" as const, cancelledDepartures: count };
  });
};

export const deleteDraftService = async (userId: string, packageId: string) => {
  const pkg = await prisma.package.findUnique({ where: { id: packageId } });
  if (!pkg) throw new CustomError("Package not found", 404);
  await assertCanEditPackage(userId, pkg);
  if (pkg.status !== "DRAFT") throw new CustomError("Only drafts may be deleted", 409);
  return prisma.$transaction(async tx => {
    if (await tx.packageBooking.count({ where: { schedule: { packageId } } })) throw new CustomError("Package has bookings", 409);
    const result = await tx.package.deleteMany({ where: { id: packageId, status: "DRAFT", updatedAt: pkg.updatedAt } });
    if (result.count !== 1) throw new CustomError("Package changed; reload and retry", 409);
    return { deleted: true };
  });
};
