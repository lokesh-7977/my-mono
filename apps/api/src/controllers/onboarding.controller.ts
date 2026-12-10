import type { Context } from "hono";
import * as OnboardingService from "../services/onboarding.service.js";
import ApiResponse from "../utils/api-response.js";
import { CustomError } from "../utils/custom-error.js";
import { logger } from "../utils/logger.js";

const handle = async (
  c: Context,
  action: (userId: string) => Promise<unknown>,
  successMessage: string,
  failureMessage: string,
  status = 200,
): Promise<Response> => {
  const userId = c.get("userId") as string;

  try {
    const result = await action(userId);
    return ApiResponse.success(successMessage, result, status).send(c);
  } catch (error) {
    if (error instanceof CustomError) {
      logger.warn({ userId, error: error.message }, failureMessage);
      return ApiResponse.error(error.message, error.statusCode).send(c);
    }

    logger.error({ userId, error }, failureMessage);
    return ApiResponse.error(failureMessage, 500).send(c);
  }
};

const body = <T>(c: Context) => c.req.valid("json" as never) as T;
const itemId = (c: Context) => c.req.param("id") ?? "";

export const getOnboardingProfile = (c: Context) =>
  handle(
    c,
    (userId) => OnboardingService.getOnboardingProfileService(userId),
    "Onboarding profile fetched successfully",
    "Failed to fetch onboarding profile",
  );

export const updateOnboardingProfile = (c: Context) =>
  handle(
    c,
    (userId) => OnboardingService.updateOnboardingProfileService(userId, body(c)),
    "Onboarding profile updated successfully",
    "Failed to update onboarding profile",
  );

export const getVendorProfile = (c: Context) =>
  handle(
    c,
    (userId) => OnboardingService.getVendorProfileService(userId),
    "Vendor profile fetched successfully",
    "Failed to fetch vendor profile",
  );

export const createVendorProfile = (c: Context) =>
  handle(
    c,
    (userId) => OnboardingService.createVendorProfileService(userId, body(c)),
    "Vendor profile created successfully",
    "Failed to create vendor profile",
    201,
  );

export const updateVendorRole = (c: Context) =>
  handle(
    c,
    (userId) => OnboardingService.updateVendorRoleService(userId, body(c)),
    "Vendor role updated successfully",
    "Failed to update vendor role",
  );

export const updateVendorEligibility = (c: Context) =>
  handle(
    c,
    (userId) => OnboardingService.updateVendorEligibilityService(userId, body(c)),
    "Vendor eligibility updated successfully",
    "Failed to update vendor eligibility",
  );

export const updateVendorExpertise = (c: Context) =>
  handle(
    c,
    (userId) => OnboardingService.updateVendorExpertiseService(userId, body(c)),
    "Vendor expertise updated successfully",
    "Failed to update vendor expertise",
  );

export const listUserExperiences = (c: Context) =>
  handle(
    c,
    (userId) => OnboardingService.listUserExperiencesService(userId),
    "Experiences fetched successfully",
    "Failed to fetch experiences",
  );

export const createUserExperience = (c: Context) =>
  handle(
    c,
    (userId) => OnboardingService.createUserExperienceService(userId, body(c)),
    "User experience created successfully",
    "Failed to create user experience",
    201,
  );

export const updateUserExperience = (c: Context) =>
  handle(
    c,
    (userId) => OnboardingService.updateUserExperienceService(userId, itemId(c), body(c)),
    "Experience updated successfully",
    "Failed to update experience",
  );

export const deleteUserExperience = (c: Context) =>
  handle(
    c,
    (userId) => OnboardingService.deleteUserExperienceService(userId, itemId(c)),
    "Experience deleted successfully",
    "Failed to delete experience",
  );

export const listUserCertifications = (c: Context) =>
  handle(
    c,
    (userId) => OnboardingService.listUserCertificationsService(userId),
    "Documents fetched successfully",
    "Failed to fetch documents",
  );

export const createUserCertification = (c: Context) =>
  handle(
    c,
    (userId) => OnboardingService.createUserCertificationService(userId, body(c)),
    "Vendor certification created successfully",
    "Failed to create vendor certification",
    201,
  );

export const updateUserCertification = (c: Context) =>
  handle(
    c,
    (userId) => OnboardingService.updateUserCertificationService(userId, itemId(c), body(c)),
    "Document updated successfully",
    "Failed to update document",
  );

export const deleteUserCertification = (c: Context) =>
  handle(
    c,
    (userId) => OnboardingService.deleteUserCertificationService(userId, itemId(c)),
    "Document deleted successfully",
    "Failed to delete document",
  );

export const submitVendorProfile = (c: Context) =>
  handle(
    c,
    (userId) => OnboardingService.submitVendorProfileService(userId),
    "Vendor profile submitted successfully",
    "Failed to submit vendor profile",
  );
