import { z } from "zod";
import type { CreateExperienceInput, Experience, UpdateVendorExpertiseInput, VendorProfileDetail } from "@/api/onboarding/onboarding.types";

export const DESCRIPTION_MAX = 2500;
export const MAX_PHOTOS = 3;

/** A whole number typed into a text field (FormInput type="number" gives a string). */
const count = (label: string, max: number) =>
  z
    .string()
    .trim()
    .min(1, `Enter ${label}`)
    .regex(/^\d+$/, "Use a whole number")
    .refine((value) => Number(value) <= max, `That seems high; enter at most ${max}`);

/**
 * Experience step. Saved in two calls: PATCH /onboarding/vendor-profile/expertise
 * (years, treks led, regions) and POST /onboarding/experiences (description, photos).
 */
export const experienceSchema = z.object({
  experienceYears: count("your years of experience", 80),
  treksLed: count("roughly how many events you have led", 10000),
  regionsWorkedIn: z.array(z.string()).min(1, "Pick at least one region"),
  description: z.string().trim().min(1, "Describe your most recent adventure").max(DESCRIPTION_MAX),
  imageUrls: z.array(z.string()).min(1, "Add at least one photo").max(MAX_PHOTOS),
});

export type ExperienceValues = z.infer<typeof experienceSchema>;

export const EXPERIENCE_DEFAULTS: ExperienceValues = {
  experienceYears: "",
  treksLed: "",
  regionsWorkedIn: [],
  description: "",
  imageUrls: [],
};

export function toExpertiseInput(values: ExperienceValues): UpdateVendorExpertiseInput {
  return {
    experienceYears: Number(values.experienceYears),
    treksLed: Number(values.treksLed),
    regionsWorkedIn: values.regionsWorkedIn,
  };
}

export function toExperienceInput(values: ExperienceValues): CreateExperienceInput {
  return { description: values.description, imageUrls: values.imageUrls };
}

/** Saved expertise (vendor profile) and the latest experience → form values. */
export function experienceFromSaved(profile: VendorProfileDetail | null | undefined, latest: Experience | undefined): ExperienceValues {
  return {
    experienceYears: profile?.experienceYears != null ? String(profile.experienceYears) : "",
    treksLed: profile?.treksLed != null ? String(profile.treksLed) : "",
    regionsWorkedIn: profile?.regionsWorkedIn ?? [],
    description: latest?.description ?? "",
    imageUrls: latest?.imageUrls ?? [],
  };
}
