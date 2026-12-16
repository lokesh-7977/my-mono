import type { Departure, DepartureState, DepartureUpdate } from "@/api/package/package.types";
import type { DeparturesSave } from "@/api/package/package.services";
import { GROUP_SIZE_MAX } from "@/components/activities/insights/departure.schema";
import { bookedSeats, CAN_CHANGE_GROUP_SIZE, formatPrice } from "@/components/activities/insights/departure-utils";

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
    /** Rupees per person, as typed. */
    price: string;
    maxGroupSize: string;
    /** Missing on a date that isn't saved yet. "new": saved, but not open for booking. */
    status?: ScheduleStatus;
    /** Its price or group size differs from the saved one. */
    isEdited?: boolean;
    /** The saved departure behind it. */
    departure?: Departure;
    /** Separate adult and child prices, as shown. They are changed on the trek's page. */
    splitPrice?: string;
};

export type ScheduleUpdates = Partial<Pick<Schedule, "price" | "maxGroupSize">>;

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

export const scheduleFromDeparture = (departure: Departure): Schedule => ({
    date: calendarDate(departure.startDate),
    price: departure.price !== null ? String(departure.price) : "",
    maxGroupSize: String(departure.maxParticipants),
    status: STATUS_OF[departure.displayStatus],
    departure,
    splitPrice: departure.price === null ? formatPrice(departure) : undefined,
});

const isSameNumber = (typed: string, saved: string) => typed !== "" && Number(typed) === Number(saved);

/** A saved date with the vendor's changes. Adult and child prices aren't changed here. */
export function applyEdit(schedule: Schedule, edit: ScheduleUpdates | undefined): Schedule {
    const price = schedule.splitPrice ? schedule.price : (edit?.price ?? schedule.price);
    const maxGroupSize = (CAN_CHANGE_GROUP_SIZE ? edit?.maxGroupSize : undefined) ?? schedule.maxGroupSize;
    const unchanged = (price === schedule.price || isSameNumber(price, schedule.price)) && isSameNumber(maxGroupSize, schedule.maxGroupSize);
    return unchanged ? schedule : { ...schedule, price, maxGroupSize, isEdited: true };
}

/** What the price and group size boxes accept while typing. */
export const isPriceText = (value: string) => /^\d*(\.\d{0,2})?$/.test(value);
export const isGroupSizeText = (value: string) => /^\d*$/.test(value) && Number(value) <= GROUP_SIZE_MAX;

/** Saving would change this date: it is new, it was changed, or it was saved but never opened. */
export const needsSaving = ({ status, isEdited }: Schedule) => status !== "cancelled" && (!status || status === "new" || isEdited === true);

/** What a date still needs, or null. */
export function scheduleProblem(schedule: Schedule): string | null {
    if (!schedule.splitPrice && !(Number(schedule.price) > 0)) return "needs a price";
    if (!(Number(schedule.maxGroupSize) > 0)) return "needs a group size";
    const booked = schedule.departure ? bookedSeats(schedule.departure) : 0;
    if (Number(schedule.maxGroupSize) < booked) return `has ${booked} booked seats, so its group size can't be lower`;
    return null;
}

/** The dates to save → what to send. */
export function departuresSave(schedules: Schedule[], durationDays: number): DeparturesSave {
    const save: DeparturesSave = { create: [], update: [], open: [] };
    for (const { date, price, maxGroupSize, status, isEdited, departure } of schedules.filter(needsSaving)) {
        if (!departure) {
            save.create.push({ ...departureDates(date, durationDays), price: Number(price), maxParticipants: Number(maxGroupSize) });
            continue;
        }
        if (isEdited) {
            const input: DepartureUpdate = {};
            // Clears the other kind of price: the API refuses a departure with both.
            if (departure.price !== null && Number(price) !== departure.price) Object.assign(input, { price: Number(price), adultPrice: null, childPrice: null });
            if (Number(maxGroupSize) !== departure.maxParticipants) input.maxParticipants = Number(maxGroupSize);
            save.update.push({ departure, input });
        }
        if (status === "new") save.open.push(departure);
    }
    return save;
}
