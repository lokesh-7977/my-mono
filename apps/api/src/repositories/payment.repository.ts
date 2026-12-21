import { prisma } from "../utils/prisma.js";
import { markPaymentsForRefund } from "./refund.repository.js";
import { uuidv7 } from "uuidv7";


export const findBookingForPayment = async (
  bookingId: string,
) => {
  return prisma.packageBooking.findUnique({
    where: {
      id: bookingId,
    },

    select: {
      id: true,
      userId: true,
      status: true,
      adultCount: true,
      childCount: true,

      totalAmountPaise: true,
      currency: true,

      firstName: true,
      lastName: true,
      email: true,
      phone: true,
      address: true,
      city: true,
      state: true,
      country: true,
      pinCode: true,

      schedule: {
        select: {
          id: true,
          packageId: true,
          cancellationRequests: { where: { status: "PENDING" }, select: { id: true }, take: 1 },
          package: { select: { teamId: true, masterTrek: { select: { difficulty: true } } } },

          startDate: true,
          bookingStartDate: true,
          bookingEndDate: true,

          status: true,
          availableSeats: true,

          allowPartialPayment: true,
          depositType: true,
          depositValue: true,
          balanceDueDaysBeforeStart: true,
        },
      },
    },
  });
};

export const updateBookingBalanceDueDate = async (
  bookingId: string,
  balanceDueDate: Date,
): Promise<void> => {
  await prisma.packageBooking.update({
    where: {
      id: bookingId,
    },

    data: {
      balanceDueDate,
    },
  });
};


export const createPendingPayment = async (
  bookingId: string,
  amountPaise: number,
  currency: string,
  paymentType: "FULL" | "DEPOSIT",
) => {
  return prisma.payment.create({
    data: {
      id: uuidv7(),

      bookingId,

      amountPaise,
      currency,
      paymentType,

      paymentGateway: "RAZORPAY",

      status: "PENDING",
    },
  });
};

export const updatePaymentGatewayOrder = async (
  paymentId: string,
  gatewayOrderId: string,
) => {
  return prisma.payment.update({
    where: {
      id: paymentId,
    },

    data: {
      gatewayOrderId,
    },
  });
};


export const findPendingPayment = async (
  bookingId: string,
  paymentType: "FULL" | "DEPOSIT",
) => {
  return prisma.payment.findFirst({
    where: {
      bookingId,
      paymentType,
      status: "PENDING",
    },

    orderBy: {
      createdAt: "desc",
    },

    select: {
      id: true,
      amountPaise: true,
      currency: true,
      gatewayOrderId: true,
    },
  });
};

export const markPaymentFailed = async (
  paymentId: string,
) => {
  return prisma.payment.update({
    where: {
      id: paymentId,
    },

    data: {
      status: "FAILED",
      failedAt: new Date(),
    },
  });
};


export const completePaymentAndConfirmBooking = async (
  paymentId: string,
  bookingId: string,
  scheduleId: string,
  participantCount: number,
  razorpayPaymentId: string,
) => {
  return prisma.$transaction(async (tx) => {
    const paidAt = new Date();

    const paymentClaim =
      await tx.payment.updateMany({
        where: {
          id: paymentId,
          status: { in: ["PENDING", "FAILED"] },
        },

        data: {
          status: "SUCCESS",
          gatewayPaymentId: razorpayPaymentId,
          paidAt,
          failedAt: null,
        },
      });

    if (paymentClaim.count === 0) {
      const existingPayment =
        await tx.payment.findUnique({
          where: {
            id: paymentId,
          },

          select: {
            id: true,
            bookingId: true,
            amount: true,
            currency: true,
            paymentType: true,
            status: true,
            gatewayOrderId: true,
            gatewayPaymentId: true,
            paidAt: true,
          },
        });

      if (!existingPayment) {
        throw new Error("PAYMENT_NOT_FOUND");
      }

      if (existingPayment.status === "SUCCESS") {
        if (existingPayment.gatewayPaymentId !== razorpayPaymentId) {
          throw new Error("PAYMENT_ID_MISMATCH");
        }
        const existingBooking =
          await tx.packageBooking.findUnique({
            where: {
              id: existingPayment.bookingId,
            },

            select: {
              id: true,
              status: true,
            },
          });

        return {
          payment: existingPayment,
          booking: existingBooking,
          alreadyProcessed: true,
          refundDue: false,
        };
      }

      throw new Error("PAYMENT_NOT_PENDING");
    }

    const payment =
      await tx.payment.findUnique({
        where: {
          id: paymentId,
        },

        select: {
          id: true,
          bookingId: true,
          amount: true,
          currency: true,
          paymentType: true,
          status: true,
          gatewayOrderId: true,
          gatewayPaymentId: true,
          paidAt: true,
        },
      });

    if (!payment) {
      throw new Error("PAYMENT_NOT_FOUND");
    }

    // The money arrived after the departure was cancelled: keep the payment and
    // give it back, instead of refusing a capture that already happened.
    const refundIfCancelled = async () => {
      const cancelled = await tx.packageBooking.findUnique({
        where: { id: bookingId },
        select: { id: true, status: true },
      });
      if (cancelled?.status !== "CANCELLED") return null;

      await markPaymentsForRefund(tx, [bookingId]);
      await tx.packageBooking.updateMany({ where: { id: bookingId }, data: { cancelNoticeDueAt: new Date() } });

      return { payment, booking: cancelled, alreadyProcessed: false, refundDue: true };
    };

    let booking;

    if (payment.paymentType === "BALANCE") {
      // Serialize different balance orders against the same booking.
      const claim = await tx.packageBooking.updateMany({
        where: { id: bookingId, status: "CONFIRMED" },
        data: { status: "CONFIRMED", updatedAt: new Date() },
      });
      if (claim.count !== 1) {
        const refund = await refundIfCancelled();
        if (refund) return refund;
        throw new Error("BOOKING_NOT_CONFIRMED");
      }
      const existingBooking = await tx.packageBooking.findUnique({
        where: { id: bookingId },
        select: { id: true, status: true, totalAmountPaise: true },
      });
      if (!existingBooking) throw new Error("BOOKING_NOT_CONFIRMED");
      const paid = await tx.payment.aggregate({
        where: { bookingId, status: "SUCCESS" },
        _sum: { amountPaise: true },
      });
      if ((paid._sum.amountPaise ?? 0) > existingBooking.totalAmountPaise) {
        throw new Error("PAYMENT_EXCEEDS_BALANCE");
      }
      booking = existingBooking;
    } else {
      // Claim the booking before consuming seats, including across different orders.
      const bookingClaim = await tx.packageBooking.updateMany({
        where: { id: bookingId, scheduleId, status: "PENDING" },
        data: { status: "CONFIRMED" },
      });
      if (bookingClaim.count !== 1) {
        const refund = await refundIfCancelled();
        if (refund) return refund;
        throw new Error("BOOKING_NOT_PENDING");
      }
      if (!Number.isInteger(participantCount) || participantCount <= 0) {
        throw new Error("INVALID_PARTICIPANT_COUNT");
      }
      const seatUpdate =
    await tx.packageSchedule.updateMany({
      where: {
        id: scheduleId,

        availableSeats: {
          gte: participantCount,
        },
      },

      data: {
        availableSeats: {
          decrement: participantCount,
        },
      },
    });

  if (seatUpdate.count !== 1) {
    throw new Error("INSUFFICIENT_SEATS");
  }

  booking =
    await tx.packageBooking.update({
      where: {
        id: bookingId,
      },

      data: {
        status: "CONFIRMED",
      },

      select: {
        id: true,
        status: true,
      },
    });
}

    return {
      payment,
      booking,
      alreadyProcessed: false,
      refundDue: false,
    };
  });
};

export const findPaymentForVerification = async (
  paymentId: string,
) => {
  return prisma.payment.findUnique({
    where: {
      id: paymentId,
    },

    select: {
      id: true,
      bookingId: true,

      amount: true,
      currency: true,
      paymentType: true,

      paymentGateway: true,
      gatewayOrderId: true,
      gatewayPaymentId: true,

      status: true,
      paidAt: true,

      booking: {
        select: {
          id: true,
          userId: true,
          status: true,

          adultCount: true,
          childCount: true,

          scheduleId: true,

          schedule: {
            select: {
              id: true,
              availableSeats: true,
            },
          },
        },
      },
    },
  });
};

export const findBookingForBalancePayment = async (
  bookingId: string,
  userId: string,
) => {
  return prisma.packageBooking.findFirst({
    where: {
      id: bookingId,
      userId,
    },

    select: {
      id: true,
      status: true,

      totalAmountPaise: true,
      currency: true,
      balanceDueDate: true,

      schedule: {
        select: {
          id: true,
          packageId: true,
          cancellationRequests: { where: { status: "PENDING" }, select: { id: true }, take: 1 },
          package: { select: { teamId: true, masterTrek: { select: { difficulty: true } } } },
          startDate: true,
          allowPartialPayment: true,
        },
      },

      payments: {
        select: {
          id: true,
          amountPaise: true,
          paymentType: true,
          status: true,
          gatewayOrderId: true,
          paymentGateway: true,
          createdAt: true,
          paidAt: true,
        },
      },
    },
  });
};

export const createBalancePayment = async (data: {
  bookingId: string;
  amountPaise: number;
  currency: string;
  gatewayOrderId: string;
}) => {
  return prisma.payment.create({
    data: {
      id: uuidv7(),
      bookingId: data.bookingId,
      amountPaise: data.amountPaise,
      currency: data.currency,
      paymentType: "BALANCE",
      paymentGateway: "RAZORPAY",
      gatewayOrderId: data.gatewayOrderId,
      status: "PENDING",
    },
  });
};

export const findPaymentByGatewayOrderId = async (
  gatewayOrderId: string,
) => {
  return prisma.payment.findFirst({
    where: {
      gatewayOrderId,
    },

    select: {
      id: true,
      bookingId: true,

      amountPaise: true,
      currency: true,

      paymentType: true,
      status: true,

      gatewayOrderId: true,
      gatewayPaymentId: true,

      booking: {
        select: {
          id: true,
          userId: true,
          scheduleId: true,
          adultCount: true,
          childCount: true,
          status: true,
        },
      },
    },
  });
};

export const markPendingPaymentFailed = async (
  paymentId: string,
  gatewayPaymentId: string,
) => {
  return prisma.payment.updateMany({
    where: {
      id: paymentId,
      status: "PENDING",
    },

    data: {
      status: "FAILED",
      gatewayPaymentId,
      failedAt: new Date(),
    },
  });
};
