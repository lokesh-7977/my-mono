import type { ItineraryDay, ItineraryDayInput, ItineraryType, PackageItinerary } from "@/api/package/package.types";
import type { ItinerarySave } from "@/api/package/package.services";
import { sameJson } from "@/lib/same-json";

const FEET_PER_METRE = 3.28084;
export const DESCRIPTION_MAX = 650;

/** Multi-day: one item per day. Single-day: timed stops through the day. */
export type TrekType = "multi" | "single";

export const trekTypeFrom = (type: ItineraryType | undefined): TrekType => (type === "SINGLE_DAY" ? "single" : "multi");
const itineraryTypeFrom = (type: TrekType): ItineraryType => (type === "single" ? "SINGLE_DAY" : "MULTI_DAY");

/** "Day 01" or "Stop 01". */
export const itemLabel = (type: TrekType, index: number) => `${type === "multi" ? "Day" : "Stop"} ${String(index + 1).padStart(2, "0")}`;

/** An itinerary item as the editor holds it: numbers as typed, altitude in feet (as the cards show it). */
export type ItineraryItem = {
    /** Local id for the editor. */
    id: string;
    /** The saved day's id, or "" for a day not saved yet. */
    serverId: string;
    title: string;
    description: string;
    startLocation: string;
    endLocation: string;
    distanceKm: string;
    /** Hours on the trail, as typed ("5.5"). */
    durationHours: string;
    altitudeFt: string;
    /** Single-day treks: time of day ("06:00"). */
    time: string;
    /** One photo per item (purpose ITINERARY_IMAGE); size 0 = unknown (a saved photo). */
    image: { url: string; name: string; size: number } | null;
};

export const newItineraryItem = (): ItineraryItem => ({
    id: crypto.randomUUID(),
    serverId: "",
    title: "",
    description: "",
    startLocation: "",
    endLocation: "",
    distanceKm: "",
    durationHours: "",
    altitudeFt: "",
    time: "",
    image: null,
});

/** A route's template text can be longer than the limit; typing can't. */
export const isDescriptionTooLong = (item: ItineraryItem) => item.description.length > DESCRIPTION_MAX;

const positive = (value: string) => Number(value) > 0;

/** What an item still needs before it can be saved (the API requires distance and altitude on every day today). */
export function missingInItem(item: ItineraryItem, type: TrekType = "multi"): string[] {
    const missing: string[] = [];
    if (type === "single" && !item.time) missing.push("time");
    if (!item.title.trim()) missing.push("title");
    if (!item.description.trim()) missing.push("description");
    else if (isDescriptionTooLong(item)) missing.push(`a shorter description (up to ${DESCRIPTION_MAX} characters)`);
    if (!item.image) missing.push("photo");
    if (!positive(item.distanceKm)) missing.push("distance");
    if (!positive(item.altitudeFt)) missing.push("altitude");
    return missing;
}

export const isItemValid = (item: ItineraryItem, type: TrekType = "multi") => missingInItem(item, type).length === 0;

/** Single-day: the first stop set earlier than the one before it. The API needs the times in order. */
export const firstStopOutOfOrder = (items: ItineraryItem[]) =>
    items.find((item, index) => item.time !== "" && items[index - 1] !== undefined && item.time < items[index - 1]!.time);

const fileNameFromUrl = (url: string) => decodeURIComponent(url.split("/").pop() ?? "") || "Photo";

/** "5.5 hours" or "5 - 6 hours" → "5.5" / "5" (the editor takes one number). */
const hoursFrom = (duration: string | null) => {
    const match = duration?.match(/\d+(\.\d+)?/);
    return match ? match[0] : "";
};

/** A template or saved day → an editor item. Template days have no id, so they stay new. */
export function itemFromDay(day: ItineraryDay): ItineraryItem {
    const photo = day.imageUrls[0];
    return {
        // Saved days keep their id, so lists keep stable keys.
        id: day.id ?? crypto.randomUUID(),
        serverId: day.id ?? "",
        title: day.title,
        description: day.description ?? "",
        startLocation: day.startLocation ?? "",
        endLocation: day.endLocation ?? "",
        distanceKm: day.distanceKm !== null ? String(day.distanceKm) : "",
        durationHours: hoursFrom(day.duration),
        altitudeFt: day.altitude !== null ? String(Math.round(day.altitude * FEET_PER_METRE)) : "",
        time: day.time ?? "",
        image: photo ? { url: photo, name: fileNameFromUrl(photo), size: 0 } : null,
    };
}

/** An editor item at a position → the API's day (altitude in metres). */
export function dayInput(item: ItineraryItem, dayNumber: number): ItineraryDayInput {
    return {
        dayNumber,
        title: item.title.trim(),
        description: item.description.trim(),
        // Optional in the product; the API requires the field, so blank is sent as "" (checklist §6).
        startLocation: item.startLocation.trim(),
        endLocation: item.endLocation.trim(),
        distanceKm: Number(item.distanceKm),
        duration: item.durationHours ? `${Number(item.durationHours)} hours` : "",
        altitude: Math.round(Number(item.altitudeFt) / FEET_PER_METRE),
        imageUrls: item.image ? [item.image.url] : [],
    };
}

/**
 * New stop times in an order that keeps the stops in time order after every request: later times from
 * the last stop back, then earlier times from the first stop on.
 */
function planRetime(changes: Array<{ id: string; from: string; time: string }>) {
    const later = changes.filter((change) => change.time > change.from).reverse();
    const earlier = changes.filter((change) => change.time < change.from);
    return [...later, ...earlier].map(({ id, time }) => ({ id, time }));
}

/**
 * The editor's items → what to send. With nothing saved yet: create the itinerary, from the route or
 * (no route) from scratch. Afterwards the type is fixed: remove saved days the vendor deleted, update days whose content or position changed,
 * add new ones. Day numbers follow the order in the editor.
 */
export function planItinerarySave(items: ItineraryItem[], saved: PackageItinerary, routeId: string | null, type: TrekType): ItinerarySave {
    const days = items.map((item, index) => ({ item, input: dayInput(item, index + 1) }));
    const withTime = ({ item, input }: (typeof days)[number]): ItineraryDayInput => (type === "single" ? { ...input, time: item.time } : input);
    if (!saved.days.length) {
        return { kind: "create", routeId, itineraryType: itineraryTypeFrom(type), days: days.map(withTime) };
    }
    const kept = new Set(items.map((item) => item.serverId).filter(Boolean));
    const plan = {
        kind: "update" as const,
        remove: saved.days.filter((day) => !kept.has(day.id)).map((day) => day.id),
        update: [] as Array<{ id: string; input: Partial<ItineraryDayInput> }>,
        add: [] as ItineraryDayInput[],
        retime: [] as Array<{ id: string; time: string }>,
    };
    const timeChanges: Array<{ id: string; from: string; time: string }> = [];
    for (const { item, input } of days) {
        if (!item.serverId) {
            plan.add.push(withTime({ item, input }));
            continue;
        }
        const original = saved.days.find((day) => day.id === item.serverId);
        if (!original || !sameJson(dayInput(itemFromDay(original), original.dayNumber), input)) plan.update.push({ id: item.serverId, input });
        if (type === "single" && item.time !== (original?.time ?? "")) timeChanges.push({ id: item.serverId, from: original?.time ?? "", time: item.time });
    }
    plan.retime = planRetime(timeChanges);
    return plan;
}

export const hasItineraryChanges = (plan: ItinerarySave) =>
    plan.kind === "create" || plan.remove.length + plan.update.length + plan.add.length + plan.retime.length > 0;
