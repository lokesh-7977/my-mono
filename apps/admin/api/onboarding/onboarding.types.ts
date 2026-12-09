/** Body of PATCH /api/onboarding/profile (apps/api/src/validators/onboarding.validator.ts). */
export interface UpdateOnboardingProfileInput {
  firstName: string;
  lastName: string;
  /** E.164, e.g. "+919876543210". */
  phone?: string;
  /** The current address; the API has no permanent address yet. */
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  pinCode?: string;
  bio?: string;
  languages?: string[];
  avatarUrl?: string;
}

export interface OnboardingProfile {
  id: string;
  name: string | null;
  phone: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  pinCode: string | null;
  languages: string[];
  avatarUrl: string | null;
  bio: string | null;
}
