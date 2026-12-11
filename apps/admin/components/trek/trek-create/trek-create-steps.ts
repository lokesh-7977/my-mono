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
