import { CustomError } from "./custom-error.js";

/** The vendor asked to cancel this departure: nobody may book or pay for it until staff decide. */
export const assertNotUnderCancellation = (schedule: { cancellationRequests?: unknown[] }) => {
  if (schedule.cancellationRequests?.length) {
    throw new CustomError("This departure may be cancelled and is not taking bookings right now", 409);
  }
};
