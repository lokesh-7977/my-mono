import { z } from "zod";
import type { PackageDraft, UpdatePackageBasicsInput } from "@/api/package/package.types";
import type { TrekItems } from "./trek-select-step";

export const TITLE_MAX = 100;
export const INTRO_MAX = 650;
export const GALLERY_MIN = 5;
export const GALLERY_MAX = 10;

/**
 * Save Draft: nothing is required, but what is typed must be valid. Difficulty isn't here: it is the
 * master trek's and can't change.
 */
export const basicsDraftSchema = z.object({
  title: z.string().trim().max(TITLE_MAX, `Keep it under ${TITLE_MAX} characters`),
  /** A place from /api/location: the trek's region by default, or a more specific town. */
  locationId: z.string(),
  /** Kilometres, as typed. */
  distanceKm: z
    .string()
    .trim()
    .refine((value) => !value || (Number(value) > 0 && Number(value) <= 500), "Enter a distance between 0 and 500 km"),
  description: z.string().trim().max(INTRO_MAX, `Keep it under ${INTRO_MAX} characters`),
  /** Uploaded image URLs (purpose PACKAGE_GALLERY). */
  galleryImages: z.array(z.string()).max(GALLERY_MAX, `Add up to ${GALLERY_MAX} photos`),
});

/** Save and Continue: the same, with everything filled in. */
const draft = basicsDraftSchema.shape;
export const basicsSchema = basicsDraftSchema.extend({
  title: draft.title.min(1, "Give your package a name"),
  locationId: draft.locationId.min(1, "Pick the region or town"),
  distanceKm: draft.distanceKm.refine((value) => value !== "", "Enter the distance"),
  description: draft.description.min(1, "Describe the trek"),
  galleryImages: draft.galleryImages.min(GALLERY_MIN, `Add at least ${GALLERY_MIN} photos`),
});

export type BasicsValues = z.infer<typeof basicsSchema>;

/** A first package name: "Triund Trek with Mriganka Paul" (the account is the vendor, or a team once team accounts ship). */
export const defaultPackageTitle = (trek: TrekItems, accountName: string | null) =>
  (accountName ? `${trek.title} with ${accountName}` : trek.title).slice(0, TITLE_MAX);

/**
 * The form's starting values: what the draft has (POST /package copies the trek's name,
 * place and distance into it; the intro starts empty, for the vendor to write), else the trek's. A title still equal to the trek's name is the API's
 * copy, not the vendor's choice, so it becomes "Trek with Account".
 */
export function basicsFromDraft(draft: PackageDraft | undefined, trek: TrekItems, accountName: string | null): BasicsValues {
  const distance = draft?.distanceKm ?? trek.distanceKm;
  return {
    title: draft?.title && draft.title !== trek.title ? draft.title : defaultPackageTitle(trek, accountName),
    locationId: draft?.locationId ?? trek.regionId,
    distanceKm: distance !== null ? String(distance) : "",
    description: draft?.description ?? "",
    galleryImages: draft?.galleryImages ?? [],
  };
}

/**
 * Form values → PATCH /basics: only what this step edits. Difficulty and duration are left out on
 * purpose: creating the draft copies both from the trek, and the duration then follows the itinerary,
 * so sending it here would overwrite it with an old value. The API refuses a blank name, place or
 * distance, so in an unfinished draft those keep their saved value.
 */
export function toBasicsInput(values: BasicsValues): UpdatePackageBasicsInput {
  return {
    title: values.title.trim() || undefined,
    description: values.description.trim(),
    locationId: values.locationId || undefined,
    distanceKm: values.distanceKm ? Number(values.distanceKm) : undefined,
    galleryImages: values.galleryImages,
  };
}
