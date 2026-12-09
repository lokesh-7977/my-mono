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

export type VendorType = "TREK_LEADER" | "LOCAL_TRAIL_GUIDE" | "MOUNTAINEER" | "EXPERIENCE_ORGANIZER" | "ACTIVITY_HOST" | "CAMP_OPERATOR";

export type VendorVerificationStatus = "DRAFT" | "PENDING" | "APPROVED" | "REJECTED";

/** Body of POST /api/onboarding/vendor-profile. Create only: a second call returns 409. */
export interface CreateVendorProfileInput {
  vendorType: VendorType;
  /** Required by the API; the Experience step sets the real value later. */
  experienceYears: number;
  companyName?: string;
  website?: string;
  bio?: string;
}

export interface VendorProfile {
  id: string;
  userId: string;
  vendorType: VendorType | null;
  experienceYears: number | null;
  companyName: string | null;
  website: string | null;
  bio: string | null;
  verificationStatus: VendorVerificationStatus;
}

/** Body of PATCH /api/onboarding/vendor-profile/expertise. Replaces all three fields. */
export interface UpdateVendorExpertiseInput {
  experienceYears: number;
  treksLed: number;
  /** State names, e.g. ["Uttarakhand", "Himachal Pradesh"]. */
  regionsWorkedIn: string[];
}

export interface VendorExpertise {
  id: string;
  userId: string;
  experienceYears: number | null;
  treksLed: number | null;
  regionsWorkedIn: string[];
}

/** Body of POST /api/onboarding/experiences. Each call adds one experience; there is no edit yet. */
export interface CreateExperienceInput {
  description: string;
  /** Confirmed upload URLs, at least one. */
  imageUrls: string[];
}

export interface Experience {
  id: string;
  userId: string;
  description: string;
  imageUrls: string[];
  verificationStatus: "PENDING" | "APPROVED" | "REJECTED";
}

/**
 * Body of POST /api/onboarding/certifications.
 * Not sent yet: the API still requires certificateNumber and has no documentType
 * (apps/docs/checklists/onboarding/onboarding-profile-checklist.md §6).
 */
export interface CreateCertificationInput {
  title: string;
  issuingOrganization: string;
  /** Required by the API today; optional once §6 is decided with the client. */
  certificateNumber?: string;
  certificateUrl: string;
  /** ISO datetime. */
  issuedAt: string;
  expiresAt?: string;
  /** Not accepted by the API yet (§6). */
  documentType?: string;
}

export interface Certification {
  id: string;
  userId: string;
  title: string;
  issuingOrganization: string;
  certificateNumber: string | null;
  certificateUrl: string;
  issuedAt: string | null;
  expiresAt: string | null;
  verificationStatus: "PENDING" | "APPROVED" | "REJECTED";
}
