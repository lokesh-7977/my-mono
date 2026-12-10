/** Body of PATCH /api/onboarding/profile (apps/api/src/validators/onboarding.validator.ts). */
export interface UpdateOnboardingProfileInput {
  firstName: string;
  lastName: string;
  /** E.164, e.g. "+919876543210". */
  phone?: string;
  /** Current address. */
  address?: string;
  /** true: permanent address is the current one (the API clears permanentAddress). */
  permanentSameAsCurrent?: boolean;
  /** Required when permanentSameAsCurrent is false. */
  permanentAddress?: string;
  /** Home region from /api/location; the API derives state, city and country from it. */
  locationId?: string;
  pinCode?: string;
  bio?: string;
  /** Codes from GET /api/language. */
  languages?: string[];
  avatarUrl?: string;
}

export interface LocationAncestor {
  id: string;
  name: string;
  type: "COUNTRY" | "STATE" | "DISTRICT" | "SUBDISTRICT" | "URBAN_LOCAL_BODY";
  slug: string | null;
}

/** GET and PATCH /api/onboarding/profile. */
export interface OnboardingProfile {
  id: string;
  /** Read-only: the login email. */
  email: string;
  name: string | null;
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
  address: string | null;
  permanentSameAsCurrent: boolean;
  /** null when permanentSameAsCurrent is true. */
  permanentAddress: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  pinCode: string | null;
  /** The stored home region, with its chain from the country down (itself last). */
  location: { id: string; name: string; type: string; chain: LocationAncestor[] } | null;
  languages: Array<{ code: string; name: string }>;
  avatarUrl: string | null;
  bio: string | null;
}

export type VendorType = "TREK_LEADER" | "LOCAL_TRAIL_GUIDE" | "MOUNTAINEER" | "EXPERIENCE_ORGANIZER" | "ACTIVITY_HOST" | "CAMP_OPERATOR";

export type VendorVerificationStatus = "DRAFT" | "PENDING" | "APPROVED" | "REJECTED";

/** Body of POST /api/onboarding/vendor-profile. Create only: a second call returns 409 (change the role with PATCH). */
export interface CreateVendorProfileInput {
  vendorType: VendorType;
  /** Optional; the Experience step sets it through PATCH /vendor-profile/expertise. */
  experienceYears?: number;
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

/** Roles can change while the profile is DRAFT or REJECTED; after submitting they are locked. */
export const ROLE_EDITABLE_STATUSES: readonly VendorVerificationStatus[] = ["DRAFT", "REJECTED"];

/** GET /api/onboarding/vendor-profile: role, expertise, eligibility and review status. */
export interface VendorProfileDetail extends VendorProfile {
  treksLed: number | null;
  regionsWorkedIn: string[];
  isAgeEligible: boolean;
  hasRequiredExperience: boolean;
  hasFirstAidCertification: boolean;
  hasSmartphoneAndWhatsApp: boolean;
  agreesToInsuranceTerms: boolean;
  agreesToSafetyStandards: boolean;
  submittedAt: string | null;
  rejectionReason: string | null;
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
  createdAt: string;
}

/** Body of POST /api/onboarding/certifications (PATCH takes any subset). */
export interface CreateCertificationInput {
  title: string;
  issuingOrganization: string;
  /** Optional until the client decides whether to collect it (onboarding-profile-checklist.md §6). */
  certificateNumber?: string;
  certificateUrl: string;
  /** ISO datetime. */
  issuedAt: string;
  expiresAt?: string;
  /** A DOCUMENT_TYPES key from certificate.config.ts. */
  documentType: string;
}

export interface Certification {
  id: string;
  userId: string;
  documentType: string | null;
  title: string;
  issuingOrganization: string;
  certificateNumber: string | null;
  certificateUrl: string;
  issuedAt: string | null;
  expiresAt: string | null;
  verificationStatus: "PENDING" | "APPROVED" | "REJECTED";
  createdAt: string;
}
