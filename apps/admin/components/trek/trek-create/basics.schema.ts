import { z } from "zod";
import type { PackageDraft, UpdatePackageBasicsInput } from "@/api/package/package.types";
import type { TrekItems } from "./trek-select-step";

export const TITLE_MAX = 100;
export const INTRO_MAX = 650;
export const GALLERY_MIN = 5;
export const GALLERY_MAX = 10;

/** Basics step: what the vendor types. Difficulty isn't here: it is the master trek's and can't change. */
export const basicsSchema = z.object({
  title: z.string().trim().min(1, "Give your package a name").max(TITLE_MAX, `Keep it under ${TITLE_MAX} characters`),
  /** A place from /api/location: the trek's region by default, or a more specific town. */
  locationId: z.string().min(1, "Pick the region or town"),
  /** Kilometres, as typed. */
  distanceKm: z
    .string()
    .trim()
    .min(1, "Enter the distance")
    .refine((value) => Number(value) > 0 && Number(value) <= 500, "Enter a distance between 0 and 500 km"),
  description: z.string().trim().min(1, "Describe the trek").max(INTRO_MAX, `Keep it under ${INTRO_MAX} characters`),
  /** Uploaded image URLs (purpose PACKAGE_GALLERY). */
  galleryImages: z
    .array(z.string())
    .min(GALLERY_MIN, `Add at least ${GALLERY_MIN} photos`)
    .max(GALLERY_MAX, `Add up to ${GALLERY_MAX} photos`),
});

export type BasicsValues = z.infer<typeof basicsSchema>;

/** A first package name: "Triund Trek with Mriganka Paul" (the account is the vendor, or a team once team accounts ship). */
export const defaultPackageTitle = (trek: TrekItems, accountName: string | null) =>
  (accountName ? `${trek.title} with ${accountName}` : trek.title).slice(0, TITLE_MAX);

/**
 * The form's starting values: what the draft has (POST /package copies the trek's name, description,
 * place and distance into it), else the trek's. A title still equal to the trek's name is the API's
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
 * Form values → PATCH /basics. Difficulty and duration are sent from the trek: publish needs
 * them on the package, and the API doesn't copy them yet (package-create-checklist.md §2).
 */
export function toBasicsInput(values: BasicsValues, trek: TrekItems, draft: PackageDraft | undefined): UpdatePackageBasicsInput {
  return {
    title: values.title.trim(),
    description: values.description.trim(),
    locationId: values.locationId,
    distanceKm: Number(values.distanceKm),
    galleryImages: values.galleryImages,
    difficulty: trek.difficulty,
    durationDays: draft?.durationDays ?? trek.durationDays,
  };
}
