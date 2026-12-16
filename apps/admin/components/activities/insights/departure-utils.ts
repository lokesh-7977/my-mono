import type { Departure, DepartureState } from "@/api/package/package.types";

export const DEPARTURE_STATE: Record<DepartureState, { label: string; className: string }> = {
  AVAILABLE: { label: "Open", className: "bg-magic-green/15 text-green-700" },
  SOLD_OUT: { label: "Sold out", className: "bg-orange-100 text-orange-700" },
  CLOSED: { label: "Booking closed", className: "bg-zinc-100 text-zinc-600" },
  NEW: { label: "Not open yet", className: "bg-primary/10 text-primary" },
  COMPLETED: { label: "Completed", className: "bg-zinc-100 text-zinc-600" },
  CANCELLED: { label: "Cancelled", className: "bg-destructive/10 text-destructive" },
};

export const formatRupees = (amount: number) => `₹${amount.toLocaleString("en-IN")}`;

/** What bookings are charged: the single price if there is one, else adult and child prices. */
export function formatPrice({ price, adultPrice, childPrice }: Departure) {
  if (price !== null) return formatRupees(price);
  if (adultPrice !== null && childPrice !== null) return `${formatRupees(adultPrice)} / ${formatRupees(childPrice)} child`;
  return "—";
}

/**
 * Whether a saved departure's group size can be changed. Off until the API moves the seats left with
 * it (my-activities-checklist.md §3): today extra places could never be booked. Everything else is
 * ready, so turning this on is the only change needed.
 */
export const CAN_CHANGE_GROUP_SIZE: boolean = false;

/** Seats taken by paid bookings. */
export const bookedSeats = (departure: Departure) => departure.maxParticipants - departure.availableSeats;

/** Not left yet, and not cancelled. */
export const isUpcoming = ({ startDate, status }: Departure) => new Date(startDate) > new Date() && status !== "CANCELLED" && status !== "COMPLETED";

/** Why a departure can't be cancelled here, or null. `pending`: its unpaid bookings. The API neither refunds nor tells trekkers (my-activities-checklist.md §3). */
export function cancelBlocker(departure: Departure, pending: number | undefined) {
  if (pending === undefined) return "its bookings aren't loaded";
  return bookedSeats(departure) > 0 || pending > 0 ? "it has bookings" : null;
}
