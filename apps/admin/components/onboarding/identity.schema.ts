import { z } from "zod";
import { isValidPhoneNumber } from "libphonenumber-js/min";
import type { OnboardingProfile, UpdateOnboardingProfileInput } from "@/api/onboarding/onboarding.types";

const ADDRESS_MAX = 500;

/** Identity step. Field names follow PATCH /api/onboarding/profile where they overlap. */
export const identitySchema = z
  .object({
    /** Confirmed upload URL from /api/upload (purpose AVATAR). */
    avatarUrl: z.string().min(1, "Add a profile photo"),
    firstName: z.string().trim().min(1, "Enter your first name").max(50, "Keep it under 50 characters"),
    lastName: z.string().trim().min(1, "Enter your last name").max(50, "Keep it under 50 characters"),
    /** E.164 from PhoneInput, e.g. "+919876543210". */
    phone: z.string().min(1, "Enter your mobile number").refine((value) => isValidPhoneNumber(value), "Enter a valid mobile number for the selected country"),
    /** Shown read-only (the login email); not sent. */
    email: z.string(),
    /** A state's location id (e.g. "STATE:5"); the API derives state and country from it. */
    locationId: z.string().min(1, "Select your region"),
    /** Codes from GET /api/language. */
    languages: z.array(z.string()).min(1, "Pick at least one language"),
    address: z.string().trim().min(1, "Enter your current address").max(ADDRESS_MAX),
    permanentSameAsCurrent: z.boolean(),
    permanentAddress: z.string().trim().max(ADDRESS_MAX),
  })
  .refine((values) => values.permanentSameAsCurrent || values.permanentAddress.length > 0, {
    path: ["permanentAddress"],
    message: "Enter your permanent address",
  });

export type IdentityValues = z.infer<typeof identitySchema>;

export const IDENTITY_DEFAULTS: IdentityValues = {
  avatarUrl: "",
  firstName: "",
  lastName: "",
  phone: "",
  email: "",
  locationId: "",
  languages: [],
  address: "",
  permanentSameAsCurrent: false,
  permanentAddress: "",
};

/** Fallbacks from the session, for a vendor who has saved nothing yet. */
export interface SessionUser {
  name: string | null;
  email: string;
  avatarUrl: string | null;
}

/**
 * The saved profile → form values, filling gaps from the session. The region
 * picker lists states, so a stored district or town shows as its state.
 */
export function identityFromProfile(profile: OnboardingProfile | undefined, user: SessionUser): IdentityValues {
  const [sessionFirst = "", ...sessionRest] = (user.name ?? "").split(" ");
  const state = profile?.location?.chain.find((place) => place.type === "STATE");
  return {
    ...IDENTITY_DEFAULTS,
    avatarUrl: profile?.avatarUrl ?? user.avatarUrl ?? "",
    firstName: profile?.firstName ?? sessionFirst,
    lastName: profile?.lastName ?? sessionRest.join(" "),
    phone: profile?.phone ?? "",
    email: profile?.email ?? user.email,
    locationId: state?.id ?? "",
    languages: profile?.languages.map((language) => language.code) ?? [],
    address: profile?.address ?? "",
    permanentSameAsCurrent: profile?.permanentSameAsCurrent ?? false,
    permanentAddress: profile?.permanentAddress ?? "",
  };
}

/** Identity values → PATCH /api/onboarding/profile body. Email is not sent (read-only). */
export function toProfileInput(values: IdentityValues): UpdateOnboardingProfileInput {
  return {
    avatarUrl: values.avatarUrl,
    firstName: values.firstName,
    lastName: values.lastName,
    phone: values.phone,
    address: values.address,
    permanentSameAsCurrent: values.permanentSameAsCurrent,
    // The API ignores and clears it when the permanent address is the current one.
    ...(values.permanentSameAsCurrent ? {} : { permanentAddress: values.permanentAddress }),
    locationId: values.locationId,
    languages: values.languages,
  };
}

export { ADDRESS_MAX };
