import { ApiError, apiRequest } from "../service/api-handler";
import { onboardingEndpoints } from "./onboarding.endpoints";
import type {
  Certification,
  CreateCertificationInput,
  CreateExperienceInput,
  CreateVendorProfileInput,
  Experience,
  OnboardingProfile,
  UpdateOnboardingProfileInput,
  UpdateVendorExpertiseInput,
  VendorExpertise,
  VendorProfile,
  VendorProfileDetail,
  VendorType,
} from "./onboarding.types";

/** The logged-in user's onboarding profile (what the Identity step saved). */
export async function getOnboardingProfile(accessToken: string): Promise<OnboardingProfile> {
  return apiRequest<OnboardingProfile>({ url: onboardingEndpoints.profile.endpoint, headers: { Authorization: `Bearer ${accessToken}` } });
}

/** Save the Identity step to the logged-in user's profile. */
export async function updateOnboardingProfile(input: UpdateOnboardingProfileInput, accessToken: string): Promise<OnboardingProfile> {
  return apiRequest<OnboardingProfile>({
    url: onboardingEndpoints.profile.endpoint,
    method: "PATCH",
    data: input,
    headers: { Authorization: `Bearer ${accessToken}` },
  });
}

/** Create the vendor profile with the chosen role. Fails with 409 if one already exists. */
export async function createVendorProfile(input: CreateVendorProfileInput, accessToken: string): Promise<VendorProfile> {
  return apiRequest<VendorProfile>({
    url: onboardingEndpoints.vendorProfile.endpoint,
    method: "POST",
    data: input,
    headers: { Authorization: `Bearer ${accessToken}` },
  });
}

/** Set years of experience, treks led and regions on the vendor profile (needs the profile to exist). */
export async function updateVendorExpertise(input: UpdateVendorExpertiseInput, accessToken: string): Promise<VendorExpertise> {
  return apiRequest<VendorExpertise>({
    url: onboardingEndpoints.vendorExpertise.endpoint,
    method: "PATCH",
    data: input,
    headers: { Authorization: `Bearer ${accessToken}` },
  });
}

/** Add one experience (description and photos) for review. */
export async function createExperience(input: CreateExperienceInput, accessToken: string): Promise<Experience> {
  return apiRequest<Experience>({
    url: onboardingEndpoints.experiences.endpoint,
    method: "POST",
    data: input,
    headers: { Authorization: `Bearer ${accessToken}` },
  });
}

/** Add one document (certificate or ID) for review. Not called yet: see CreateCertificationInput. */
export async function createCertification(input: CreateCertificationInput, accessToken: string): Promise<Certification> {
  return apiRequest<Certification>({
    url: onboardingEndpoints.certifications.endpoint,
    method: "POST",
    data: input,
    headers: { Authorization: `Bearer ${accessToken}` },
  });
}

/** The current user's vendor profile, or null before the Role step has created one (the API answers 404). */
export async function getVendorProfile(accessToken: string): Promise<VendorProfileDetail | null> {
  try {
    return await apiRequest<VendorProfileDetail>({ url: onboardingEndpoints.vendorProfile.endpoint, headers: { Authorization: `Bearer ${accessToken}` } });
  } catch (err) {
    if (err instanceof ApiError && err.statusCode === 404) return null;
    throw err;
  }
}

/** Change the role. Allowed while the profile is DRAFT or REJECTED; 409 once onboarding is submitted. */
export async function updateVendorRole(vendorType: VendorType, accessToken: string): Promise<VendorProfile> {
  return apiRequest<VendorProfile>({
    url: onboardingEndpoints.vendorProfile.endpoint,
    method: "PATCH",
    data: { vendorType },
    headers: { Authorization: `Bearer ${accessToken}` },
  });
}

/** The current user's experiences, newest first. */
export async function getExperiences(accessToken: string): Promise<Experience[]> {
  return apiRequest<Experience[]>({ url: onboardingEndpoints.experiences.endpoint, headers: { Authorization: `Bearer ${accessToken}` } });
}

/** Edit an experience (owner only, while it is unreviewed; 409 once reviewed). */
export async function updateExperience(id: string, input: Partial<CreateExperienceInput>, accessToken: string): Promise<Experience> {
  return apiRequest<Experience>({
    url: onboardingEndpoints.experience(id).endpoint,
    method: "PATCH",
    data: input,
    headers: { Authorization: `Bearer ${accessToken}` },
  });
}

/** The current user's documents. */
export async function getCertifications(accessToken: string): Promise<Certification[]> {
  return apiRequest<Certification[]>({ url: onboardingEndpoints.certifications.endpoint, headers: { Authorization: `Bearer ${accessToken}` } });
}

/** Edit a document (owner only, while the vendor profile is DRAFT or REJECTED). */
export async function updateCertification(id: string, input: Partial<CreateCertificationInput>, accessToken: string): Promise<Certification> {
  return apiRequest<Certification>({
    url: onboardingEndpoints.certification(id).endpoint,
    method: "PATCH",
    data: input,
    headers: { Authorization: `Bearer ${accessToken}` },
  });
}

/** Remove a document (same rules as editing). */
export async function deleteCertification(id: string, accessToken: string): Promise<void> {
  await apiRequest<unknown>({ url: onboardingEndpoints.certification(id).endpoint, method: "DELETE", headers: { Authorization: `Bearer ${accessToken}` } });
}

/** Send the vendor profile for staff review. 400 lists missing required documents, or says it was already submitted. */
export async function submitOnboarding(accessToken: string): Promise<void> {
  await apiRequest<unknown>({ url: onboardingEndpoints.submit.endpoint, method: "POST", headers: { Authorization: `Bearer ${accessToken}` } });
}
