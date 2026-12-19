import { assertNotUnderCancellation } from "../utils/departure-review.js";
import { assertTeamBookingEligibility } from "./team-booking-eligibility.service.js";
import { createBooking, findBookingDetailById, findBookingForPaymentOptions, findBookingSummaryById, findScheduleForBooking, updateBookingContactInfo } from "../repositories/booking.repository.js";
import type { BookingPaymentDisplayStatus, BookingSummary, CreateBookingInput, CreateBookingResponse, GetBookingDetailResponse, GetBookingPaymentOptionsResponse, UpdateBookingContactInfoInput, UpdateBookingContactInfoResponse } from "../types/booking.js";
import { findTeamMember } from "../repositories/team.repository.js";
import { CustomError } from "../utils/custom-error.js";
import { depositPaise, toRupees } from "../utils/money.js";
import type { RefundStatus, UserRole } from "@mono/database";

const canViewBooking = async (
  userId: string,
  role: UserRole,
  booking: {
    userId: string;
    schedule: {
      package: { teamId: string | null; createdBy: { id: string } };
    };
  },
): Promise<boolean> => {
  if (role === "ADMIN" || booking.userId === userId) {
    return true;
  }

  const pkg = booking.schedule.package;

  if (pkg.createdBy.id === userId) {
    return true;
  }

  if (!pkg.teamId) {
    return false;
  }

  const member = await findTeamMember(pkg.teamId, userId);

  return member?.status === "ACTIVE";
};




export const createBookingService = async (
  userId: string,
  input: CreateBookingInput,
): Promise<CreateBookingResponse> => {
  const schedule = await findScheduleForBooking(
    input.scheduleId,
  );

  if (!schedule) {
    throw new CustomError(
      "Package schedule not found",
      404,
    );
  }

  if (
    schedule.package.status !== "PUBLISHED" ||
    schedule.package.visibility !== "PUBLIC"
  ) {
    throw new CustomError(
      "Package is not available for booking",
      400,
    );
  }

  if (schedule.status !== "OPEN") {
    throw new CustomError(
      "This schedule is not open for booking",
      404,
    );
  }

  if (input.childCount > 0) {
    if (schedule.package.participants === "ADULTS_ONLY") throw new CustomError("This package is for adults only", 400);
    if (!input.guardianConfirmed) throw new CustomError("Guardian confirmation is required when booking children", 400);
  }
  if (input.childAges) {
    const { minChildAge, maxChildAge } = schedule.package;
    if (input.childAges.length !== input.childCount) throw new CustomError("Send one age for each child", 400);
    if (minChildAge != null && maxChildAge != null && input.childAges.some((age) => age < minChildAge || age > maxChildAge)) {
      throw new CustomError(`This trek takes children from ${minChildAge} to ${maxChildAge} years`, 400);
    }
  }
  await assertTeamBookingEligibility(schedule.package);
  assertNotUnderCancellation(schedule);

  const now = new Date();

  if (
    schedule.bookingStartDate &&
    now < schedule.bookingStartDate
  ) {
    throw new CustomError(
      "Booking has not started yet",
      400,
    );
  }

  if (
    schedule.bookingEndDate &&
    now > schedule.bookingEndDate
  ) {
    throw new CustomError(
      "Booking has already closed",
      400,
    );
  }

  if (schedule.startDate <= now) {
    throw new CustomError(
      "This schedule has already started",
      400,
    );
  }

  const totalParticipants =
    input.adultCount + input.childCount;

  if (schedule.availableSeats <= 0) {
    throw new CustomError(
      "Schedule is fully booked",
      409,
    );
  }

  if (
    totalParticipants > schedule.availableSeats
  ) {
    throw new CustomError(
      `Only ${schedule.availableSeats} seats are available`,
      400,
    );
  }

  let subtotalPaise: number;

 
  if (schedule.pricePaise !== null) {
    subtotalPaise =
      totalParticipants * schedule.pricePaise;
  }

 
  else if (
    schedule.adultPricePaise !== null &&
    schedule.childPricePaise !== null
  ) {
    subtotalPaise =
      input.adultCount * schedule.adultPricePaise +
      input.childCount * schedule.childPricePaise;
  } else {
    throw new CustomError(
      "Valid pricing is not configured for this schedule",
      400,
    );
  }

 
  const discountAmountPaise = 0;
  const bookingFeePaise = 0;

  const totalAmountPaise =
    subtotalPaise - discountAmountPaise + bookingFeePaise;

  const balanceDueDate: Date | null = null;

  return createBooking({
    userId,
    input,
    subtotalPaise,
    discountAmountPaise,
    bookingFeePaise,
    totalAmountPaise,
    currency: schedule.currency,
    balanceDueDate,
  });
};


export const getBookingDetailService = async (
  userId: string,
  role: UserRole,
  bookingId: string,
): Promise<GetBookingDetailResponse> => {
  const booking =
    await findBookingDetailById(bookingId);

  if (!booking) {
    throw new CustomError(
      "Booking not found",
      404,
    );
  }

  if (!(await canViewBooking(userId, role, booking))) {
    throw new CustomError(
      "You are not authorized to view this booking",
      403,
    );
  }

  const userName =
    booking.user.name?.trim() ?? "";

  const nameParts = userName
    ? userName.split(/\s+/)
    : [];

  const fallbackFirstName =
    nameParts.length > 0
      ? nameParts[0]
      : null;

  const fallbackLastName =
    nameParts.length > 1
      ? nameParts.slice(1).join(" ")
      : null;

  return {
    id: booking.id,
    status: booking.status,

    guardianConfirmed: booking.guardianConfirmed,
    guardianConfirmedAt: booking.guardianConfirmedAt,
    personalInfo: {
      // Booking snapshot always wins once saved.
      firstName:
        booking.firstName ??
        fallbackFirstName,

      lastName:
        booking.lastName ??
        fallbackLastName,

      email:
        booking.email ??
        booking.user.email ??
        null,

      phone:
        booking.phone ??
        booking.user.phone ??
        null,

      address:
        booking.address ?? null,

      city:
        booking.city ??
        booking.user.city ??
        null,

      state:
        booking.state ??
        booking.user.state ??
        null,

      country:
        booking.country ??
        booking.user.country ??
        null,

      pinCode:
        booking.pinCode ?? null,

      message:
        booking.message ?? null,
    },

    orderSummary: {
      packageId:
        booking.schedule.package.id,

      packageTitle:
        booking.schedule.package.title ??
        booking.schedule.package.masterTrek.name,

      trekLeader: {
        id:
          booking.schedule.package.createdBy.id,

        name:
          booking.schedule.package.createdBy.name,

        avatarUrl:
          booking.schedule.package.createdBy.avatarUrl,
      },

      scheduleId:
        booking.schedule.id,

      startDate:
        booking.schedule.startDate,

      endDate:
        booking.schedule.endDate,

      adultCount:
        booking.adultCount,

      childCount:
        booking.childCount,

      childAges:
        booking.childAges,

      subtotal:
        booking.subtotal,

      discountAmount:
        booking.discountAmount,

      bookingFee:
        booking.bookingFee,

      totalAmount:
        booking.totalAmount,

      currency:
        booking.currency,

      cancellationPolicy:
        booking.schedule.cancellationPolicy,
    },
  };
};


export const updateBookingContactInfoService = async (
  userId: string,
  role: UserRole,
  bookingId: string,
  input: UpdateBookingContactInfoInput,
): Promise<UpdateBookingContactInfoResponse> => {
  const booking =
    await findBookingDetailById(bookingId);

  if (!booking) {
    throw new CustomError(
      "Booking not found",
      404,
    );
  }

  if (booking.userId !== userId && role !== "ADMIN") {
    throw new CustomError(
      "You are not authorized to update this booking",
      403,
    );
  }

  if (booking.status !== "PENDING") {
    throw new CustomError(
      "Only pending bookings can be updated",
      400,
    );
  }

  return updateBookingContactInfo(
    bookingId,
    input,
  );
};


export const getBookingPaymentOptionsService = async (
  userId: string,
  bookingId: string,
): Promise<GetBookingPaymentOptionsResponse> => {
  const booking =
    await findBookingForPaymentOptions(bookingId);

  if (!booking) {
    throw new CustomError(
      "Booking not found",
      404,
    );
  }


  if (booking.userId !== userId) {
    throw new CustomError(
      "You are not authorized to access this booking",
      403,
    );
  }

  
  if (booking.status !== "PENDING") {
    throw new CustomError(
      "Payment options are only available for pending bookings",
      400,
    );
  }

 
  if (
    !booking.firstName ||
    !booking.lastName ||
    !booking.email ||
    !booking.phone ||
    !booking.address ||
    !booking.city ||
    !booking.state ||
    !booking.country ||
    !booking.pinCode
  ) {
    throw new CustomError(
      "Complete booking information before proceeding to payment",
      400,
    );
  }

  const schedule = booking.schedule;
  const now = new Date();

  if (schedule.status !== "OPEN") {
    throw new CustomError(
      "This schedule is not open for booking",
      400,
    );
  }

  if (schedule.startDate <= now) {
    throw new CustomError(
      "This schedule has already started",
      400,
    );
  }

  if (
    schedule.bookingStartDate &&
    now < schedule.bookingStartDate
  ) {
    throw new CustomError(
      "Booking has not opened yet for this schedule",
      400,
    );
  }

  if (
    schedule.bookingEndDate &&
    now > schedule.bookingEndDate
  ) {
    throw new CustomError(
      "Booking has closed for this schedule",
      400,
    );
  }

  if (schedule.availableSeats < booking.adultCount + booking.childCount) {
    throw new CustomError(
      "No seats are available for this schedule",
      400,
    );
  }

  const totalPaise = booking.totalAmountPaise;

  let depositAvailable = false;
  let depositAmount: number | null = null;
  let remainingAmount: number | null = null;
  let balanceDueDate: Date | null = null;

  if (
    schedule.allowPartialPayment &&
    schedule.depositType &&
    schedule.depositValue !== null &&
    schedule.balanceDueDaysBeforeStart !== null
  ) {
    const deposit = depositPaise(totalPaise, {
      depositType: schedule.depositType,
      depositValue: schedule.depositValue,
    });

    /*
     * A deposit only makes sense when it is
     * greater than zero AND less than the total.
     */
    if (
      deposit > 0 &&
      deposit < totalPaise
    ) {
      depositAvailable = true;

      depositAmount = toRupees(deposit);
      remainingAmount = toRupees(totalPaise - deposit);

      balanceDueDate =
        new Date(schedule.startDate);

      balanceDueDate.setUTCDate(
        balanceDueDate.getUTCDate() -
          schedule.balanceDueDaysBeforeStart,
      );
    }
  }

  return {
    bookingId: booking.id,

    totalAmount: toRupees(totalPaise),
    currency: booking.currency,

    paymentOptions: {
      full: {
        available: true,
        amount: toRupees(totalPaise),
      },

      deposit: {
        available: depositAvailable,
        amount: depositAvailable
          ? depositAmount
          : null,

        remainingAmount: depositAvailable
          ? remainingAmount
          : null,

        balanceDueDate: depositAvailable
          ? balanceDueDate
          : null,
      },
    },
  };
};


/** A failed attempt is retried by the jobs, so to the trekker it is still on its way. */
const refundSummary = (
  payments: Array<{ refundStatus: RefundStatus | null; refundAmountPaise: number | null; refundedAt: Date | null }>,
): BookingSummary["paymentSummary"]["refund"] => {
  const refunds = payments.filter(({ refundStatus }) => refundStatus);
  if (!refunds.length) return null;

  const done = refunds.every(({ refundStatus }) => refundStatus === "PROCESSED");
  const latest = Math.max(...refunds.map(({ refundedAt }) => refundedAt?.getTime() ?? 0));

  return {
    status: done ? "REFUNDED" : "IN_PROGRESS",
    amount: toRupees(refunds.reduce((sum, { refundAmountPaise }) => sum + (refundAmountPaise ?? 0), 0)),
    refundedAt: done ? new Date(latest) : null,
  };
};

export const getBookingSummaryService = async (
  bookingId: string,
  userId: string,
): Promise<BookingSummary> => {
  const booking =
    await findBookingSummaryById(
      bookingId,
      userId,
    );

  if (!booking) {
    throw new CustomError(
      "Booking not found",
      404,
    );
  }

  const amountPaidPaise = booking.payments.reduce(
    (total, payment) => total + payment.amountPaise,
    0,
  );

  const remainingPaise = Math.max(
    booking.totalAmountPaise - amountPaidPaise,
    0,
  );

  const latestSuccessfulPayment =
    booking.payments[0] ?? null;

  const paymentStatus: BookingPaymentDisplayStatus =
    amountPaidPaise <= 0
      ? "UNPAID"
      : remainingPaise > 0
        ? "PARTIALLY_PAID"
        : "PAID";

  return {
    bookingId: booking.id,
    bookingStatus: booking.status,
    bookedAt: booking.bookedAt,

    guardianConfirmed: booking.guardianConfirmed,
    guardianConfirmedAt: booking.guardianConfirmedAt,
    personalInfo: {
      firstName: booking.firstName,
      lastName: booking.lastName,
      email: booking.email,
      phone: booking.phone,
      address: booking.address,
      city: booking.city,
      state: booking.state,
      country: booking.country,
      pinCode: booking.pinCode,
      message: booking.message,
    },

    orderSummary: {
      packageId: booking.schedule.package.id,
      packageTitle: booking.schedule.package.title ?? "",
      trekLeader: {
        id: booking.schedule.package.createdBy.id,
        name: booking.schedule.package.createdBy.name ?? "",
        avatarUrl: booking.schedule.package.createdBy.avatarUrl,
      },
      scheduleId: booking.schedule.id,
      startDate: booking.schedule.startDate,
      endDate: booking.schedule.endDate,
      adultCount: booking.adultCount,
      childCount: booking.childCount,
      childAges: booking.childAges,
      cancellationPolicy:
        booking.schedule.cancellationPolicy,
    },

    priceSummary: {
      subtotal: booking.subtotal,
      discountAmount: booking.discountAmount,
      bookingFee: booking.bookingFee,
      totalAmount: booking.totalAmount,
      currency: booking.currency,
    },

    paymentSummary: {
      paymentStatus,
      paymentType:
        latestSuccessfulPayment?.paymentType ?? null,
      amountPaid: toRupees(amountPaidPaise),
      remainingAmount: toRupees(remainingPaise),
      balanceDueDate: booking.balanceDueDate,
      paymentGateway:
        latestSuccessfulPayment?.paymentGateway ?? null,
      paidAt: latestSuccessfulPayment?.paidAt ?? null,
      refund: refundSummary(booking.payments),
    },
  };
};