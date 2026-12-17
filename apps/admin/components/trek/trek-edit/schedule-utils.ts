import type { Departure, DepartureState, DepartureUpdate, PackageDraft } from "@/api/package/package.types";
import type { DeparturesSave } from "@/api/package/package.services";
import { GROUP_SIZE_MAX } from "@/components/activities/insights/departure.schema";
import { bookedSeats, CAN_CHANGE_GROUP_SIZE } from "@/components/activities/insights/departure-utils";

export const STATUS = {
    new: { label: "New", value: "new" },
    available: { label: "Available", value: "available" },
    sold_out: { label: "Sold Out", value: "sold_out" },
    closed: { label: "Closed", value: "closed" },
    cancelled: { label: "Cancelled", value: "cancelled" },
} as const;

export type ScheduleStatus = keyof typeof STATUS;

/** One date on the calendar. */
export type Schedule = {
    date: Date;
    /** Rupees as typed: for everyone, or for adults when children pay a different price. */
    price: string;
    /** Children pay `childPrice` instead of `price`. */
    split: boolean;
    childPrice: string;
    maxGroupSize: string;
    /** Missing on a date that isn't saved yet. "new": saved, but not open for booking. */
    status?: ScheduleStatus;
    /** Its prices or group size differ from the saved one. */
    isEdited?: boolean;
    /** The saved departure behind it. */
    departure?: Departure;
};

export type ScheduleUpdates = Partial<Pick<Schedule, "price" | "split" | "childPrice" | "maxGroupSize">>;

/** How the package's Pricing step treats children, for its departures. */
export interface ChildPricing {
    /** A date can have a child price. */
    offered: boolean;
    /** New dates start with a child price: the trek charges children differently. */
    byDefault: boolean;
    /** "0" when children join for free. */
    baseChildPrice: string;
    /** A child price of 0 is accepted. */
    freeAllowed: boolean;
}

/**
 * Follows the Pricing step's choice. The API doesn't store it yet (package-create-checklist.md §13), so
 * until then the saved departures tell: a trek with a child price on any of them charges children
 * differently, and new dates start with the latest one. Without any, new dates have one price, and a
 * child price can still be added. Free children need the same API update.
 */
export function childPricingOf({ participants, defaultChildPrice }: Pick<PackageDraft, "participants" | "defaultChildPrice">, departures: Departure[]): ChildPricing {
    if (participants === undefined) {
        // Earliest first from the API, so the last one found is the latest date.
        const childPrice = departures.filter(({ status, price, childPrice }) => status !== "CANCELLED" && price === null && childPrice !== null).at(-1)?.childPrice;
        return { offered: true, byDefault: childPrice != null, baseChildPrice: asText(childPrice ?? null), freeAllowed: false };
    }
    const split = participants !== "ADULTS_ONLY" && defaultChildPrice != null;
    return { offered: split, byDefault: split, baseChildPrice: split ? String(defaultChildPrice) : "", freeAllowed: true };
}

const STATUS_OF: Record<DepartureState, ScheduleStatus> = {
    NEW: "new",
    AVAILABLE: "available",
    SOLD_OUT: "sold_out",
    CLOSED: "closed",
    COMPLETED: "closed",
    CANCELLED: "cancelled",
};

/**
 * Departures are whole days. They are stored at fixed UTC times that fall on the same date in India,
 * so the website and the portal show the day the vendor picked.
 */
export const calendarDate = (iso: string) => {
    const date = new Date(iso);
    return new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
};

/** Start at 00:00 UTC on the picked day; end at 12:00 UTC on the last day, so a one-day trek still ends after it starts. */
export const departureDates = (date: Date, durationDays: number) => ({
    startDate: new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())).toISOString(),
    endDate: new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate() + durationDays - 1, 12)).toISOString(),
});

const asText = (amount: number | null) => (amount !== null ? String(amount) : "");

export const scheduleFromDeparture = (departure: Departure): Schedule => ({
    date: calendarDate(departure.startDate),
    // With both kinds, bookings are charged the single price.
    price: asText(departure.price ?? departure.adultPrice),
    split: departure.price === null && departure.childPrice !== null,
    childPrice: asText(departure.childPrice),
    maxGroupSize: String(departure.maxParticipants),
    status: STATUS_OF[departure.displayStatus],
    departure,
});

const isSameNumber = (typed: string, saved: string) => typed === saved || (typed !== "" && saved !== "" && Number(typed) === Number(saved));
/** The child price only counts when children pay a different one. */
const hasSamePrices = (a: Schedule, b: Schedule) => a.split === b.split && isSameNumber(a.price, b.price) && (!a.split || isSameNumber(a.childPrice, b.childPrice));

/** A saved date with the vendor's changes. */
export function applyEdit(schedule: Schedule, edit: ScheduleUpdates | undefined): Schedule {
    if (!edit) return schedule;
    const edited = { ...schedule, ...edit };
    if (!CAN_CHANGE_GROUP_SIZE) edited.maxGroupSize = schedule.maxGroupSize;
    const unchanged = hasSamePrices(edited, schedule) && isSameNumber(edited.maxGroupSize, schedule.maxGroupSize);
    // Kept even when nothing that counts changed, e.g. a child price typed before unticking its box.
    return { ...edited, isEdited: !unchanged };
}

/** What the price and group size boxes accept while typing. */
export const isPriceText = (value: string) => /^\d*(\.\d{0,2})?$/.test(value);
export const isGroupSizeText = (value: string) => /^\d*$/.test(value) && Number(value) <= GROUP_SIZE_MAX;

/** Saving would change this date: it is new, it was changed, or it was saved but never opened. */
export const needsSaving = ({ status, isEdited }: Schedule) => status !== "cancelled" && (!status || status === "new" || isEdited === true);

/** What a date still needs, or null. */
export function scheduleProblem(schedule: Schedule, { freeAllowed }: Pick<ChildPricing, "freeAllowed">): string | null {
    if (!(Number(schedule.price) > 0)) return schedule.split ? "needs an adult price" : "needs a price";
    if (schedule.split && (schedule.childPrice === "" || (Number(schedule.childPrice) === 0 && !freeAllowed))) {
        return freeAllowed ? "needs a child price (0 if children join for free)" : "needs a child price above 0";
    }
    if (!(Number(schedule.maxGroupSize) > 0)) return "needs a group size";
    const booked = schedule.departure ? bookedSeats(schedule.departure) : 0;
    if (Number(schedule.maxGroupSize) < booked) return `has ${booked} booked seats, so its group size can't be lower`;
    return null;
}

/** The dates to save → what to send. */
export function departuresSave(schedules: Schedule[], durationDays: number): DeparturesSave {
    const save: DeparturesSave = { create: [], update: [], open: [] };
    for (const schedule of schedules.filter(needsSaving)) {
        const { date, split, maxGroupSize, status, isEdited, departure } = schedule;
        const price = Number(schedule.price);
        const childPrice = Number(schedule.childPrice);
        if (!departure) {
            save.create.push({ ...departureDates(date, durationDays), ...(split ? { adultPrice: price, childPrice } : { price }), maxParticipants: Number(maxGroupSize) });
            continue;
        }
        if (isEdited) {
            const input: DepartureUpdate = {};
            // Clears the other kind of price: the API refuses a departure with both.
            if (!hasSamePrices(schedule, scheduleFromDeparture(departure))) {
                Object.assign(input, split ? { price: null, adultPrice: price, childPrice } : { price, adultPrice: null, childPrice: null });
            }
            if (Number(maxGroupSize) !== departure.maxParticipants) input.maxParticipants = Number(maxGroupSize);
            save.update.push({ departure, input });
        }
        if (status === "new") save.open.push(departure);
    }
    return save;
}
