import type { PackageDraft } from "@/api/package/package.types";
import { toFeet } from "@/lib/units";

export const plural = (count: number, unit: string) => `${count} ${unit}${count === 1 ? "" : "s"}`;

interface Facts {
  distanceKm: number | null;
  /** Metres. */
  maxAltitude: number | null;
  durationDays: number | null;
  durationHours: number | null;
}

/** "12 km • 2 Days • 9,711 ft", with whatever is known. */
export function activityFacts({ distanceKm, maxAltitude, durationDays, durationHours }: Facts) {
  const altitudeFt = toFeet(maxAltitude);
  const duration = durationHours ? plural(durationHours, "Hour") : durationDays ? plural(durationDays, "Day") : null;
  return [distanceKm ? `${distanceKm} km` : null, duration, altitudeFt ? `${altitudeFt.toLocaleString("en-IN")} ft` : null].filter(Boolean).join(" • ");
}

/** The package's own page loads the whole package: the facts as the list sends them. */
export const draftFacts = (draft: PackageDraft): Facts => ({ ...draft, maxAltitude: draft.masterTrek.maxAltitude });

export const activityImage = (draft: PackageDraft) => draft.galleryImages[0] ?? draft.masterTrek.coverImageUrl;
