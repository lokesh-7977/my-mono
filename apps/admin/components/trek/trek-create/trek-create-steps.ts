import type { PackageDraft } from "@/api/package/package.types";
import { GALLERY_MIN } from "./basics.schema";

/** Steps of the create-package wizard, in order. Select Trek creates the draft; the rest save to it. */
export const STEPS = ["SELECT_TREK", "BASICS", "ITINERARY", "INCLUSIONS", "PRICING", "SUCCESS"] as const;
export type Step = (typeof STEPS)[number];

/** The steps shown in the tab bar (Select Trek and Success are full screens). */
export const TAB_STEPS: readonly Step[] = ["BASICS", "ITINERARY", "INCLUSIONS", "PRICING"];

export const STEP_LABELS: Record<Step, string> = {
  SELECT_TREK: "Select Trek",
  BASICS: "Basics",
  ITINERARY: "Itinerary",
  INCLUSIONS: "Inclusions",
  PRICING: "Pricing",
  SUCCESS: "Success",
};

/** Where a resumed draft opens: its first unfinished step, or the last one (to publish) when all are done. */
export function resumeStep(draft: PackageDraft): Step {
  // A new draft has the trek's copied details but no photos, so the gallery tells whether Basics was saved.
  // Save Draft can also store photos without an intro.
  if (draft.galleryImages.length < GALLERY_MIN || !draft.description?.trim()) return "BASICS";
  if (draft.itineraryDays.length === 0) return "ITINERARY";
  // What the API needs to publish; Save Draft can store part of it.
  const { inclusions, exclusions, packingList, fitnessAndExperienceRequirement: fitness } = draft;
  if (inclusions.length + exclusions.length === 0 || packingList.length === 0 || !fitness?.trim()) return "INCLUSIONS";
  return "PRICING";
}

/** A published package's pages: its figures, its details, and its departure calendar. */
export const activityHref = (packageId: string) => `/treks/${encodeURIComponent(packageId)}`;
export const editHref = (packageId: string) => `${activityHref(packageId)}/edit`;
export const departuresHref = (packageId: string) => `${activityHref(packageId)}/departures`;

/** The wizard's address: with a draft, a reload or a shared link reopens it. */
export const wizardHref = (draftId: string | null) => (draftId ? `/treks/new?draft=${encodeURIComponent(draftId)}` : "/treks/new");
