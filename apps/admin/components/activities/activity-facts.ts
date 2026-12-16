import type { PackageDraft } from "@/api/package/package.types";
import { toFeet } from "@/lib/units";

export const plural = (count: number, unit: string) => `${count} ${unit}${count === 1 ? "" : "s"}`;

/** "12 km • 2 Days • 9,711 ft", with whatever is known. */
export function activityFacts({ durationDays, durationHours }: { durationDays: number | null; durationHours: number | null }, details: PackageDraft | undefined) {
  const altitudeFt = toFeet(details?.masterTrek.maxAltitude ?? null);
  const duration = durationHours ? plural(durationHours, "Hour") : durationDays ? plural(durationDays, "Day") : null;
  return [details?.distanceKm ? `${details.distanceKm} km` : null, duration, altitudeFt ? `${altitudeFt.toLocaleString("en-IN")} ft` : null].filter(Boolean).join(" • ");
}

export const activityImage = (details: PackageDraft | undefined) => details?.galleryImages[0] ?? details?.masterTrek.coverImageUrl;
