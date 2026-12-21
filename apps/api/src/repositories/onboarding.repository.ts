import { prisma } from "../utils/prisma.js";
import { uuidv7 } from "uuidv7";
import type {
  UpdateUserProfileData,
  CreateVendorProfileInput,
  VendorProfileResponse,
  VendorProfileDetailResponse,
  UpdateVendorEligibilityInput,
  VendorEligibilityResponse,
  VendorExpertiseData,
  VendorExpertiseResponse,
  UserExperienceData,
  UserExperienceResponse,
  UserCertificationData,
  UserCertificationResponse,
  VendorSubmitResponse,
} from "../types/index.js";
import type { VendorType } from "@mono/database";

/** Stored profile fields; the service resolves languages and location. */
const profileSelect = {
  id: true,
  email: true,
  name: true,
  firstName: true,
  lastName: true,
  phone: true,
  address: true,
  permanentAddress: true,
  permanentSameAsCurrent: true,
  locationId: true,
  city: true,
  state: true,
  country: true,
  pinCode: true,
  languages: true,
  avatarUrl: true,
  bio: true,
} as const;

export type StoredOnboardingProfile = Awaited<ReturnType<typeof findOnboardingProfile>>;

export const findOnboardingProfile = async (userId: string) => {
  return prisma.user.findUnique({
    where: { id: userId },
    select: profileSelect,
  });
};

export const updateOnboardingProfile = async (
  userId: string,
  data: UpdateUserProfileData,
) => {
  return prisma.user.update({
    where: { id: userId },
    data,
    select: profileSelect,
  });
};

export const findUserById = async (userId: string) => {
  return prisma.user.findUnique({
    where: {
      id: userId,
    },
  });
};

const vendorProfileSelect = {
  id: true,
  userId: true,
  vendorType: true,
  trekRole: true,
  experienceYears: true,
  companyName: true,
  website: true,
  bio: true,
  verificationStatus: true,
} as const;

export const createVendorProfile = async (
  userId: string,
  data: CreateVendorProfileInput,
): Promise<VendorProfileResponse> => {
  return prisma.vendorProfile.create({
    data: {
      id: uuidv7(),
      userId,
      vendorType: data.vendorType,
      experienceYears: data.experienceYears ?? null,
      companyName: data.companyName,
      website: data.website,
      bio: data.bio,
    },
    select: vendorProfileSelect,
  });
};

export const updateVendorType = async (
  userId: string,
  vendorType: VendorType,
): Promise<VendorProfileResponse> => {
  return prisma.vendorProfile.update({
    where: { userId },
    data: { vendorType },
    select: vendorProfileSelect,
  });
};

export const findVendorProfileByUserId = async (userId: string) => {
  return prisma.vendorProfile.findUnique({
    where: {
      userId,
    },
  });
};

/** Stored rows; the service adds the resolved `regions` / `issueYear`. */
export type StoredVendorProfileDetail = Omit<VendorProfileDetailResponse, "regions">;
export type StoredVendorExpertise = Omit<VendorExpertiseResponse, "regions">;
export type StoredUserCertification = Omit<UserCertificationResponse, "issueYear">;

export const findVendorProfileDetail = async (
  userId: string,
): Promise<StoredVendorProfileDetail | null> => {
  return prisma.vendorProfile.findUnique({
    where: { userId },
    select: {
      ...vendorProfileSelect,
      treksLed: true,
      regionsWorkedIn: true,
      regionIds: true,
      isAgeEligible: true,
      hasRequiredExperience: true,
      hasFirstAidCertification: true,
      hasSmartphoneAndWhatsApp: true,
      agreesToInsuranceTerms: true,
      agreesToSafetyStandards: true,
      submittedAt: true,
      rejectionReason: true,
    },
  });
};

export const updateVendorEligibility = async (
  userId: string,
  data: UpdateVendorEligibilityInput,
): Promise<VendorEligibilityResponse> => {
  return prisma.vendorProfile.update({
    where: {
      userId,
    },
    data,
    select: {
      id: true,
      userId: true,
      isAgeEligible: true,
      hasRequiredExperience: true,
      hasFirstAidCertification: true,
      hasSmartphoneAndWhatsApp: true,
      agreesToInsuranceTerms: true,
      agreesToSafetyStandards: true,
    },
  });
};

export const updateVendorExpertise = async (
  userId: string,
  data: VendorExpertiseData,
): Promise<StoredVendorExpertise> => {
  return prisma.vendorProfile.update({
    where: {
      userId,
    },
    data,
    select: {
      id: true,
      userId: true,
      experienceYears: true,
      treksLed: true,
      regionsWorkedIn: true,
      regionIds: true,
    },
  });
};

const experienceSelect = {
  id: true,
  userId: true,
  description: true,
  imageUrls: true,
  verificationStatus: true,
  createdAt: true,
} as const;

export const createUserExperience = async (
  userId: string,
  data: UserExperienceData,
): Promise<UserExperienceResponse> => {
  return prisma.userExperience.create({
    data: {
      id: uuidv7(),
      userId,
      description: data.description,
      imageUrls: data.imageUrls,
    },
    select: experienceSelect,
  });
};

/** Self-submitted experiences only: trip-generated ones are not editable here. */
export const findUserExperiences = async (
  userId: string,
): Promise<UserExperienceResponse[]> => {
  return prisma.userExperience.findMany({
    where: { userId, source: "SELF_SUBMITTED" },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: experienceSelect,
  });
};

export const findUserExperienceById = async (id: string) => {
  return prisma.userExperience.findUnique({
    where: { id },
    select: { ...experienceSelect, source: true },
  });
};

export const updateUserExperience = async (
  id: string,
  data: Partial<UserExperienceData>,
): Promise<UserExperienceResponse> => {
  return prisma.userExperience.update({
    where: { id },
    data,
    select: experienceSelect,
  });
};

export const deleteUserExperience = async (id: string): Promise<void> => {
  await prisma.userExperience.delete({ where: { id } });
};

const certificationSelect = {
  id: true,
  userId: true,
  documentType: true,
  title: true,
  issuingOrganization: true,
  certificateNumber: true,
  certificateUrl: true,
  issuedAt: true,
  expiresAt: true,
  verificationStatus: true,
  createdAt: true,
} as const;

export const createUserCertification = async (
  userId: string,
  data: UserCertificationData & { title: string; issuingOrganization: string; certificateUrl: string },
): Promise<StoredUserCertification> => {
  return prisma.userCertification.create({
    data: {
      id: uuidv7(),
      userId,
      documentType: data.documentType,
      title: data.title,
      issuingOrganization: data.issuingOrganization,
      certificateNumber: data.certificateNumber ?? null,
      certificateUrl: data.certificateUrl,
      issuedAt: data.issuedAt ?? null,
      expiresAt: data.expiresAt ?? null,
    },
    select: certificationSelect,
  });
};

export const findUserCertifications = async (
  userId: string,
): Promise<StoredUserCertification[]> => {
  return prisma.userCertification.findMany({
    where: { userId },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: certificationSelect,
  });
};

export const findUserCertificationById = async (id: string) => {
  return prisma.userCertification.findUnique({
    where: { id },
    select: certificationSelect,
  });
};

export const updateUserCertification = async (
  id: string,
  data: UserCertificationData,
): Promise<StoredUserCertification> => {
  return prisma.userCertification.update({
    where: { id },
    data: {
      ...data,
      // An edited document needs checking again.
      verificationStatus: "PENDING",
      verifiedAt: null,
    },
    select: certificationSelect,
  });
};

export const deleteUserCertification = async (id: string): Promise<void> => {
  await prisma.userCertification.delete({ where: { id } });
};

export const submitVendorProfile = async (
  userId: string,
): Promise<VendorSubmitResponse> => {
  return prisma.vendorProfile.update({
    where: {
      userId,
    },
    data: {
      verificationStatus: "PENDING",
      submittedAt: new Date(),
    },
    select: {
      id: true,
      userId: true,
      verificationStatus: true,
      submittedAt: true,
    },
  });
};
