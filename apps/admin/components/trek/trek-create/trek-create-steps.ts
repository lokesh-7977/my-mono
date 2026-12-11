import type { ItineraryItem } from "./itinerary-editor";

/** Steps of the create-package wizard, in order. Select Trek creates the draft; the rest save to it. */
export const STEPS = ["SELECT_TREK", "BASICS", "ITINERARY", "INCLUSIONS", "SUCCESS"] as const;
export type Step = (typeof STEPS)[number];

/** The steps shown in the tab bar (Select Trek and Success are full screens). */
export const TAB_STEPS: readonly Step[] = ["BASICS", "ITINERARY", "INCLUSIONS"];

export const STEP_LABELS: Record<Step, string> = {
  SELECT_TREK: "Select Trek",
  BASICS: "Basics",
  ITINERARY: "Itinerary",
  INCLUSIONS: "Inclusions",
  SUCCESS: "Success",
};

/**
 * Itinerary and Inclusions still keep their values in the wizard until they save to the API
 * (their own refactor slices). Basics saves to the draft.
 */
export type PackageDetails = {
  itinerary: ItineraryItem[];
  isMultiDayActivity: boolean;
  inclusions: { item: string; status: "yes" | "no" }[];
  pricing: string;
  group_size: string;
  fitness_description: string;
  requirements: string[];
};

export const EMPTY_PACKAGE_DETAILS: PackageDetails = {
  itinerary: [],
  isMultiDayActivity: true,
  inclusions: [],
  pricing: "",
  group_size: "",
  fitness_description: "",
  requirements: [],
};
