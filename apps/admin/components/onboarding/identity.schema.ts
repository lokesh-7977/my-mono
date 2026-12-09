import { z } from "zod";
import { isValidPhoneNumber } from "libphonenumber-js/min";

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
    email: z.email("Enter a valid email"),
    state: z.string().min(1, "Select your region"),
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
  state: "",
  languages: [],
  address: "",
  permanentSameAsCurrent: false,
  permanentAddress: "",
};

export { ADDRESS_MAX };
