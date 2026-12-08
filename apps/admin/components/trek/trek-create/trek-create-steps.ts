import type { ItineraryItem } from "./itinerary-editor";

/** Steps of the create-package wizard and the form state it builds. */
export const TAB_NAMES = {
  SELECT_TREK: "Select Trek",
  BASICS: "Basics",
  ITINERARY: "Itinerary",
  INCLUSIONS: "Inclusions",
  SUCCESS: "Success",
} as const;

export type PackageDetails = {
  ativity_type: string;
  baseTrekId: string;
  baseTrekName: string;
  name: string;
  region: string;
  distance: string;
  difficulty: string;
  intro: string;
  gallery: File[];
  itinerary: ItineraryItem[];
  isMultiDayActivity: boolean;
  inclusions: { item: string; status: 'yes' | 'no' }[];
  pricing: string;
  group_size: string;
  fitness_description: string;
  requirements: string[];
};
