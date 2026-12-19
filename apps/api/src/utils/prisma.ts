import { PrismaClient } from "@mono/database";
import { toRupees } from "./money.js";

/**
 * Amounts are stored in paise and read in rupees: selecting `price` or
 * `totalAmount` returns a computed field. The stored ...Paise fields are left
 * out of results unless selected by name, which is what arithmetic should do.
 */
export const prisma = new PrismaClient({
  omit: {
    // Internal copy of latitude/longitude for the geo index; never in responses.
    location: { geoPoint: true },
    packageSchedule: { pricePaise: true, adultPricePaise: true, childPricePaise: true },
    packageBooking: {
      subtotalPaise: true,
      discountAmountPaise: true,
      bookingFeePaise: true,
      totalAmountPaise: true,
    },
    payment: { amountPaise: true, refundAmountPaise: true },
  },
}).$extends({
  result: {
    packageSchedule: {
      price: {
        needs: { pricePaise: true },
        compute: (schedule) => toRupees(schedule.pricePaise),
      },
      adultPrice: {
        needs: { adultPricePaise: true },
        compute: (schedule) => toRupees(schedule.adultPricePaise),
      },
      childPrice: {
        needs: { childPricePaise: true },
        compute: (schedule) => toRupees(schedule.childPricePaise),
      },
    },
    packageBooking: {
      subtotal: {
        needs: { subtotalPaise: true },
        compute: (booking) => toRupees(booking.subtotalPaise),
      },
      discountAmount: {
        needs: { discountAmountPaise: true },
        compute: (booking) => toRupees(booking.discountAmountPaise),
      },
      bookingFee: {
        needs: { bookingFeePaise: true },
        compute: (booking) => toRupees(booking.bookingFeePaise),
      },
      totalAmount: {
        needs: { totalAmountPaise: true },
        compute: (booking) => toRupees(booking.totalAmountPaise),
      },
    },
    payment: {
      amount: {
        needs: { amountPaise: true },
        compute: (payment) => toRupees(payment.amountPaise),
      },
      refundAmount: {
        needs: { refundAmountPaise: true },
        compute: (payment) => toRupees(payment.refundAmountPaise),
      },
    },
  },
});

/** The client inside `prisma.$transaction(async (tx) => ...)`. */
export type TransactionClient = Omit<typeof prisma, "$connect" | "$disconnect" | "$on" | "$transaction" | "$extends" | "$use">;
