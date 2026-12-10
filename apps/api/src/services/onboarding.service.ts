import { logger } from "../utils/logger.js";
import * as OnboardingRepository from "../repositories/onboarding.repository.js";
import type { StoredOnboardingProfile } from "../repositories/onboarding.repository.js";
import type {
  UpdateOnboardingProfileInput,
  OnboardingProfileResponse,
  UpdateUserProfileData,
  CreateVendorProfileInput,
  UpdateVendorRoleInput,
  VendorProfileResponse,
  VendorProfileDetailResponse,
  UpdateVendorEligibilityInput,
  VendorEligibilityResponse,
  UpdateVendorExpertiseInput,
  VendorExpertiseResponse,
  CreateUserExperienceInput,
  UpdateUserExperienceInput,
  UserExperienceResponse,
  CreateUserCertificationInput,
  UpdateUserCertificationInput,
  UserCertificationResponse,
  VendorSubmitResponse,
  LocationAncestor,
} from "../types/index.js";
import { CustomError } from "../utils/custom-error.js";
import { resolveLanguageCodes } from "./language.service.js";
import { resolveLocationAncestors } from "./location.service.js";
import { assertOwnUploads } from "./media-ownership.service.js";
import { missingRequiredDocuments } from "../utils/onboarding-documents.js";

/** Vendor profile states in which the vendor may still change onboarding data. */
const EDITABLE_STATUSES = new Set(["DRAFT", "REJECTED"]);

const requireVendorProfile = async (userId: string) => {
  const profile = await OnboardingRepository.findVendorProfileByUserId(userId);

  if (!profile) {
    throw new CustomError("Vendor profile not found", 404);
  }

  return profile;
};

/** Legacy rows only have `name`: split it on the first space. */
const splitName = (name: string | null) => {
  const [first = "", ...rest] = (name ?? "").trim().split(/\s+/);
  return { firstName: first || null, lastName: rest.join(" ") || null };
};

const toProfileResponse = async (
  stored: NonNullable<StoredOnboardingProfile>,
  chain?: LocationAncestor[],
): Promise<OnboardingProfileResponse> => {
  const { locationId, languages, ...rest } = stored;
  const locationChain = chain ?? (locationId ? await resolveLocationAncestors(locationId) : []);
  const self = locationChain[locationChain.length - 1];
  const fallbackName = splitName(stored.name);

  return {
    ...rest,
    firstName: stored.firstName ?? fallbackName.firstName,
    lastName: stored.lastName ?? fallbackName.lastName,
    location: self ? { id: self.id, name: self.name, type: self.type, chain: locationChain } : null,
    languages: await resolveLanguageCodes(languages, false),
  };
};

/** state / city / country names for display, derived from the location chain. */
const namesFromChain = (chain: LocationAncestor[]) => {
  const byType = (type: string) => chain.find((node) => node.type === type)?.name;
  const self = chain[chain.length - 1]!;

  return {
    country: byType("COUNTRY"),
    state: byType("STATE"),
    // The district or town itself; a state or country has no city.
    city: self.type === "STATE" || self.type === "COUNTRY" ? undefined : self.name,
  };
};

export const getOnboardingProfileService = async (
  userId: string,
): Promise<OnboardingProfileResponse> => {
  const stored = await OnboardingRepository.findOnboardingProfile(userId);

  if (!stored) {
    throw new CustomError("User not found", 404);
  }

  return toProfileResponse(stored);
};

export const updateOnboardingProfileService = async (
  userId: string,
  data: UpdateOnboardingProfileInput,
): Promise<OnboardingProfileResponse> => {
  const user = await OnboardingRepository.findUserById(userId);

  if (!user) {
    logger.warn(
      { userId },
      "Onboarding profile update failed: user not found",
    );

    throw new CustomError("User not found", 404);
  }

  const {
    firstName,
    lastName,
    languages,
    locationId,
    permanentAddress,
    permanentSameAsCurrent,
    ...profileData
  } = data;

  await assertOwnUploads(userId, [profileData.avatarUrl], "AVATAR", [user.avatarUrl]);

  if (languages) {
    await resolveLanguageCodes(languages, true);
  }

  let chain: LocationAncestor[] | undefined;

  if (locationId) {
    chain = await resolveLocationAncestors(locationId);

    if (chain.length === 0) {
      throw new CustomError("Location not found", 400);
    }
  }

  const update: UpdateUserProfileData = {
    ...profileData,
    name: `${firstName} ${lastName}`.trim(),
    firstName,
    lastName,
    ...(languages && { languages: [...new Set(languages)] }),
    ...(chain && { locationId, ...namesFromChain(chain) }),
    ...(permanentSameAsCurrent === true && {
      permanentSameAsCurrent: true,
      permanentAddress: null,
    }),
    ...(permanentSameAsCurrent !== true && permanentAddress !== undefined && {
      permanentSameAsCurrent: false,
      permanentAddress,
    }),
  };

  const updated = await OnboardingRepository.updateOnboardingProfile(userId, update);

  logger.info(
    { userId },
    "User onboarding profile updated",
  );

  return toProfileResponse(updated, chain);
};

export const createVendorProfileService = async (
  userId: string,
  data: CreateVendorProfileInput,
): Promise<VendorProfileResponse> => {
  const existingProfile =
    await OnboardingRepository.findVendorProfileByUserId(userId);

  if (existingProfile) {
    logger.warn(
      { userId },
      "Vendor profile creation failed: vendor profile already exists",
    );

    throw new CustomError(
      "Vendor profile already exists",
      409,
    );
  }

  const profile = await OnboardingRepository.createVendorProfile(
    userId,
    data,
  );

  logger.info(
    { userId, vendorProfileId: profile.id },
    "Vendor profile created successfully",
  );

  return profile;
};

export const getVendorProfileService = async (
  userId: string,
): Promise<VendorProfileDetailResponse> => {
  const profile = await OnboardingRepository.findVendorProfileDetail(userId);

  if (!profile) {
    throw new CustomError("Vendor profile not found", 404);
  }

  return profile;
};

/** The role can change until onboarding is submitted (or after a rejection). */
export const updateVendorRoleService = async (
  userId: string,
  data: UpdateVendorRoleInput,
): Promise<VendorProfileResponse> => {
  const profile = await requireVendorProfile(userId);

  if (!EDITABLE_STATUSES.has(profile.verificationStatus)) {
    throw new CustomError("Your role can't be changed after submitting onboarding.", 409);
  }

  const updated = await OnboardingRepository.updateVendorType(userId, data.vendorType);

  logger.info(
    { userId, from: profile.vendorType, to: data.vendorType },
    "Vendor role changed",
  );

  return updated;
};

export const updateVendorEligibilityService = async (
  userId: string,
  data: UpdateVendorEligibilityInput,
): Promise<VendorEligibilityResponse> => {
  const existingProfile = await requireVendorProfile(userId);

  const updatedProfile = await OnboardingRepository.updateVendorEligibility(
    userId,
    data,
  );

  logger.info(
    { userId, vendorProfileId: existingProfile.id },
    "Vendor eligibility updated successfully",
  );

  return updatedProfile;
};

export const updateVendorExpertiseService = async (
  userId: string,
  data: UpdateVendorExpertiseInput,
): Promise<VendorExpertiseResponse> => {
  const existingProfile = await requireVendorProfile(userId);

  const updatedProfile = await OnboardingRepository.updateVendorExpertise(
    userId,
    data,
  );

  logger.info(
    { userId, vendorProfileId: existingProfile.id },
    "Vendor expertise updated successfully",
  );

  return updatedProfile;
};

export const createUserExperienceService = async (
  userId: string,
  data: CreateUserExperienceInput,
): Promise<UserExperienceResponse> => {
  await requireVendorProfile(userId);
  await assertOwnUploads(userId, data.imageUrls, "EXPERIENCE_PROOF");

  const experience = await OnboardingRepository.createUserExperience(
    userId,
    data,
  );

  logger.info(
    { userId, experienceId: experience.id },
    "User experience created successfully",
  );

  return experience;
};

export const listUserExperiencesService = (
  userId: string,
): Promise<UserExperienceResponse[]> => OnboardingRepository.findUserExperiences(userId);

/** Owner only, while the experience is still unverified (PENDING). */
const requireEditableExperience = async (userId: string, experienceId: string) => {
  const experience = await OnboardingRepository.findUserExperienceById(experienceId);

  if (!experience || experience.userId !== userId || experience.source !== "SELF_SUBMITTED") {
    throw new CustomError("Experience not found", 404);
  }

  if (experience.verificationStatus !== "PENDING") {
    throw new CustomError("A reviewed experience can't be changed", 409);
  }

  return experience;
};

export const updateUserExperienceService = async (
  userId: string,
  experienceId: string,
  data: UpdateUserExperienceInput,
): Promise<UserExperienceResponse> => {
  const experience = await requireEditableExperience(userId, experienceId);

  if (data.imageUrls) {
    await assertOwnUploads(userId, data.imageUrls, "EXPERIENCE_PROOF", experience.imageUrls);
  }

  return OnboardingRepository.updateUserExperience(experienceId, data);
};

export const deleteUserExperienceService = async (
  userId: string,
  experienceId: string,
): Promise<{ id: string }> => {
  await requireEditableExperience(userId, experienceId);
  await OnboardingRepository.deleteUserExperience(experienceId);

  return { id: experienceId };
};

/** Documents can change while the vendor profile is DRAFT or REJECTED. */
const requireEditableDocuments = async (userId: string) => {
  const profile = await requireVendorProfile(userId);

  if (!EDITABLE_STATUSES.has(profile.verificationStatus)) {
    throw new CustomError("Documents can't be changed after submitting onboarding.", 409);
  }

  return profile;
};

export const createUserCertificationService = async (
  userId: string,
  data: CreateUserCertificationInput,
): Promise<UserCertificationResponse> => {
  await requireEditableDocuments(userId);
  await assertOwnUploads(userId, [data.certificateUrl], "CERTIFICATE");

  const certification =
    await OnboardingRepository.createUserCertification(
      userId,
      data,
    );

  logger.info(
    { userId, certificationId: certification.id },
    "Vendor certification created successfully",
  );

  return certification;
};

export const listUserCertificationsService = (
  userId: string,
): Promise<UserCertificationResponse[]> => OnboardingRepository.findUserCertifications(userId);

const requireOwnCertification = async (userId: string, certificationId: string) => {
  const certification = await OnboardingRepository.findUserCertificationById(certificationId);

  if (!certification || certification.userId !== userId) {
    throw new CustomError("Document not found", 404);
  }

  return certification;
};

export const updateUserCertificationService = async (
  userId: string,
  certificationId: string,
  data: UpdateUserCertificationInput,
): Promise<UserCertificationResponse> => {
  await requireEditableDocuments(userId);
  const certification = await requireOwnCertification(userId, certificationId);
  await assertOwnUploads(userId, [data.certificateUrl], "CERTIFICATE", [certification.certificateUrl]);

  return OnboardingRepository.updateUserCertification(certificationId, data);
};

export const deleteUserCertificationService = async (
  userId: string,
  certificationId: string,
): Promise<{ id: string }> => {
  await requireEditableDocuments(userId);
  await requireOwnCertification(userId, certificationId);
  await OnboardingRepository.deleteUserCertification(certificationId);

  return { id: certificationId };
};

export const submitVendorProfileService = async (
  userId: string,
): Promise<VendorSubmitResponse> => {
  const vendorProfile =
    await OnboardingRepository.findVendorProfileByUserId(userId);

  if (!vendorProfile) {
    logger.warn(
      { userId },
      "Vendor profile submission failed: vendor profile not found",
    );

    throw new CustomError("Vendor profile not found", 404);
  }

  if (vendorProfile.verificationStatus === "PENDING") {
    logger.warn(
      { userId },
      "Vendor profile submission failed: vendor profile already submitted",
    );

    throw new CustomError(
      "Vendor profile already submitted",
      400,
    );
  }

  if (vendorProfile.verificationStatus === "APPROVED") {
    logger.warn(
      { userId },
      "Vendor profile submission failed: vendor profile already approved",
    );

    throw new CustomError(
      "Vendor profile already approved",
      400,
    );
  }

  // The form enforces these, but the API must not trust the form.
  const missing = missingRequiredDocuments(
    vendorProfile.vendorType,
    await OnboardingRepository.findUserCertifications(userId),
  );

  if (missing.length > 0) {
    throw new CustomError(`Missing required documents: ${missing.join(", ")}`, 400);
  }

  const result = await OnboardingRepository.submitVendorProfile(userId);

  logger.info(
    { userId, vendorProfileId: result.id },
    "Vendor profile submitted successfully",
  );

  return result;
};
