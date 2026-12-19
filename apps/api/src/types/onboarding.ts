import type { z } from "@hono/zod-openapi";
import type { DocumentType, VendorType, VendorVerificationStatus, VerificationStatus } from "@mono/database";
import type { LocationAncestor } from "./location.js";
import type {
  UpdateOnboardingProfileSchema,
  CreateVendorProfileSchema,
  UpdateVendorRoleSchema,
  UpdateVendorEligibilitySchema,
  UpdateVendorExpertiseSchema,
  CreateUserExperienceSchema,
  UpdateUserExperienceSchema,
  CreateUserCertificationSchema,
  UpdateUserCertificationSchema,
} from "../validators/onboarding.validator.js";

export type UpdateOnboardingProfileInput =
  z.infer<typeof UpdateOnboardingProfileSchema>;

/** Same shape from GET and PATCH /api/onboarding/profile. */
export type OnboardingProfileResponse = {
  id: string;
  /** Read-only: changing a login email needs its own verified flow. */
  email: string;
  name: string | null;
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
  /** Current address. */
  address: string | null;
  permanentSameAsCurrent: boolean;
  /** null when permanentSameAsCurrent is true. */
  permanentAddress: string | null;
  /** The permanent address to show: `address` when permanentSameAsCurrent, else permanentAddress. */
  permanentAddressResolved: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  pinCode: string | null;
  /** The stored home region with its chain from the country down (itself last). */
  location: { id: string; name: string; type: string; chain: LocationAncestor[] } | null;
  languages: Array<{ code: string; name: string }>;
  avatarUrl: string | null;
  bio: string | null;
};

export type UpdateUserProfileData = {
  name: string;
  firstName: string;
  lastName: string;
  phone?: string;
  address?: string;
  permanentAddress?: string | null;
  permanentSameAsCurrent?: boolean;
  locationId?: string;
  city?: string;
  state?: string;
  country?: string;
  pinCode?: string;
  languages?: string[];
  avatarUrl?: string;
  bio?: string;
};

export type CreateVendorProfileInput =
  z.infer<typeof CreateVendorProfileSchema>;

export type UpdateVendorRoleInput = z.infer<typeof UpdateVendorRoleSchema>;

export type VendorProfileResponse = {
  id: string;
  userId: string;
  experienceYears: number | null;
  companyName: string | null;
  website: string | null;
  bio: string | null;
  vendorType: VendorType | null;
  /** Trek role added by an approved upgrade, next to vendorType. */
  trekRole: VendorType | null;
  verificationStatus: VendorVerificationStatus;
};

/** A region the vendor has worked in: a location from /api/location. */
export type VendorRegion = { id: string; name: string; type: string };

/** GET /api/onboarding/vendor-profile: role, expertise, eligibility and status. */
export type VendorProfileDetailResponse = VendorProfileResponse & {
  treksLed: number | null;
  /** Deprecated: names of `regions`. */
  regionsWorkedIn: string[];
  regionIds: string[];
  regions: VendorRegion[];
  isAgeEligible: boolean;
  hasRequiredExperience: boolean;
  hasFirstAidCertification: boolean;
  hasSmartphoneAndWhatsApp: boolean;
  agreesToInsuranceTerms: boolean;
  agreesToSafetyStandards: boolean;
  submittedAt: Date | null;
  rejectionReason: string | null;
};

export type UpdateVendorEligibilityInput =
  z.infer<typeof UpdateVendorEligibilitySchema>;

export type VendorEligibilityResponse = {
  id: string;
  userId: string;
  isAgeEligible: boolean;
  hasRequiredExperience: boolean;
  hasFirstAidCertification: boolean;
  hasSmartphoneAndWhatsApp: boolean;
  agreesToInsuranceTerms: boolean;
  agreesToSafetyStandards: boolean;
};

export type UpdateVendorExpertiseInput =
  z.infer<typeof UpdateVendorExpertiseSchema>;

export type VendorExpertiseResponse = {
  id: string;
  userId: string;
  experienceYears: number | null;
  treksLed: number | null;
  /** Deprecated: names of `regions`. */
  regionsWorkedIn: string[];
  regionIds: string[];
  regions: VendorRegion[];
};

/** What the repository stores for PATCH /vendor-profile/expertise. */
export type VendorExpertiseData = {
  experienceYears: number;
  treksLed: number;
  regionIds: string[];
  regionsWorkedIn: string[];
};

export type CreateUserExperienceInput =
  z.infer<typeof CreateUserExperienceSchema>;

export type UpdateUserExperienceInput =
  z.infer<typeof UpdateUserExperienceSchema>;

/** Stored experience fields; images are already resolved to our upload URLs. */
export type UserExperienceData = { description: string; imageUrls: string[] };

export type UserExperienceResponse = {
  id: string;
  userId: string;
  description: string;
  imageUrls: string[];
  verificationStatus: VerificationStatus;
  createdAt: Date;
};

export type CreateUserCertificationInput =
  z.infer<typeof CreateUserCertificationSchema>;

export type UpdateUserCertificationInput =
  z.infer<typeof UpdateUserCertificationSchema>;

/** Stored certification fields; the document is resolved to our upload URL. */
export type UserCertificationData = {
  documentType?: DocumentType;
  title?: string;
  issuingOrganization?: string;
  certificateNumber?: string;
  certificateUrl?: string;
  issuedAt?: Date;
  expiresAt?: Date;
};

export type UserCertificationResponse = {
  id: string;
  userId: string;
  documentType: DocumentType | null;
  title: string;
  issuingOrganization: string;
  certificateNumber: string | null;
  certificateUrl: string;
  issuedAt: Date | null;
  /** UTC year of issuedAt. */
  issueYear: number | null;
  expiresAt: Date | null;
  verificationStatus: VerificationStatus;
  createdAt: Date;
};

export type VendorSubmitResponse = {
  id: string;
  userId: string;
  verificationStatus: VendorVerificationStatus;
  submittedAt: Date | null;
};
