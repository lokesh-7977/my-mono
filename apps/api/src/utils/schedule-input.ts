import { toPaise, toRupees } from "./money.js";
import type { CreatePackageScheduleInput, UpdatePackageScheduleInput } from "../types/package.js";
export const normalizeSchedule = (input: CreatePackageScheduleInput | UpdatePackageScheduleInput, old?: any, defaults?: any) => {
  const data: any = { ...old, ...input };
  if (input.price !== undefined && input.price !== null) { data.adultPrice = null; data.childPrice = null; }
  else if (input.adultPrice != null || input.childPrice != null) data.price = null;
  if (!old && data.price == null && data.adultPrice == null && data.childPrice == null) {
    data.price = toRupees(defaults?.defaultPricePaise ?? null);
    data.adultPrice = toRupees(defaults?.defaultAdultPricePaise ?? null);
    data.childPrice = toRupees(defaults?.defaultChildPricePaise ?? null);
  }
  // An unchanged child price from before the package became adults only may stay.
  if (defaults?.participants === "ADULTS_ONLY" && data.childPrice != null && data.childPrice !== old?.childPrice) throw new Error("Adults-only packages cannot set a child price");
  data.maxParticipants ??= defaults?.defaultGroupSize;
  data.minParticipants ??= 1;
  data.allowPartialPayment ??= false;
  data.currency ??= "INR";
  if (!data.maxParticipants || data.minParticipants > data.maxParticipants) throw new Error("Invalid group size");
  if (data.price == null && (data.adultPrice == null || data.childPrice == null)) throw new Error("Provide a price or both adult and child prices");
  if (input.price != null && (input.adultPrice != null || input.childPrice != null)) throw new Error("Use one pricing mode");
  if (!data.startDate || data.startDate <= new Date()) throw new Error("Departure has already started");
  if (data.endDate <= data.startDate) throw new Error("End date must be after start date");
  if (data.bookingStartDate && data.bookingEndDate && data.bookingEndDate <= data.bookingStartDate) throw new Error("Booking end must follow booking start");
  if (old && ["CANCELLED", "COMPLETED"].includes(old.status)) throw new Error("Departure is cancelled or completed");
  if (old && data.maxParticipants < old.maxParticipants - old.availableSeats) throw new Error("Capacity cannot be lower than existing booked seats");
  if (data.allowPartialPayment) {
    if (!data.depositType || !data.depositValue || !data.balanceDueDaysBeforeStart) throw new Error("Complete the deposit policy");
    if (data.depositType === "PERCENTAGE" && data.depositValue >= 100) throw new Error("Percentage deposit must be less than 100");
    if (data.bookingStartDate && new Date(data.startDate.getTime() - data.balanceDueDaysBeforeStart * 86400000) < data.bookingStartDate) throw new Error("Balance due date cannot be before booking start date");
  }
  return {
    startDate: data.startDate, endDate: data.endDate,
    bookingStartDate: data.bookingStartDate ?? null, bookingEndDate: data.bookingEndDate ?? null,
    pricePaise: toPaise(data.price ?? null), adultPricePaise: toPaise(data.adultPrice ?? null), childPricePaise: toPaise(data.childPrice ?? null),
    minParticipants: data.minParticipants, maxParticipants: data.maxParticipants, currency: data.currency,
    allowPartialPayment: data.allowPartialPayment,
    depositType: data.allowPartialPayment ? data.depositType : null,
    depositValue: data.allowPartialPayment ? data.depositValue : null,
    balanceDueDaysBeforeStart: data.allowPartialPayment ? data.balanceDueDaysBeforeStart : null,
    cancellationPolicy: data.cancellationPolicy ?? null,
  };
};

