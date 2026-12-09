import { z } from "zod";
import { isValidPhoneNumber } from "libphonenumber-js/min";
import type { UpdateOnboardingProfileInput } from "@/api/onboarding/onboarding.types";

const ADDRESS_MAX = 500;

/**
 * Identity step. Field names follow PATCH /api/onboarding/profile where they overlap.
 * No permanent address yet: the API stores one address only
 * (apps/docs/checklists/onboarding/onboarding-profile-checklist.md §2).
 */
export const identitySchema = z.object({
  /** Confirmed upload URL from /api/upload (purpose AVATAR). */
  avatarUrl: z.string().min(1, "Add a profile photo"),
  firstName: z.string().trim().min(1, "Enter your first name").max(50, "Keep it under 50 characters"),
  lastName: z.string().trim().min(1, "Enter your last name").max(50, "Keep it under 50 characters"),
  /** E.164 from PhoneInput, e.g. "+919876543210". */
  phone: z.string().min(1, "Enter your mobile number").refine((value) => isValidPhoneNumber(value), "Enter a valid mobile number for the selected country"),
  /** Shown read-only (the login email); not sent. */
  email: z.string(),
  state: z.string().min(1, "Select your region"),
  languages: z.array(z.string()).min(1, "Pick at least one language"),
  address: z.string().trim().min(1, "Enter your current address").max(ADDRESS_MAX),
});

export type IdentityValues = z.infer<typeof identitySchema>;

export const IDENTITY_DEFAULTS: IdentityValues = {
  avatarUrl: "",
  firstName: "",
  lastName: "",
  phone: "",
  email: "",
  state: "",
  languages: [],
  address: "",
};

export { ADDRESS_MAX };

/** Identity values → PATCH /api/onboarding/profile body. Email is not sent (read-only). */
export function toProfileInput(values: IdentityValues): UpdateOnboardingProfileInput {
  return {
    avatarUrl: values.avatarUrl,
    firstName: values.firstName,
    lastName: values.lastName,
    phone: values.phone,
    address: values.address,
    state: values.state,
    // Regions come from India's states only (useIndianStates).
    country: "India",
    languages: values.languages,
  };
}
