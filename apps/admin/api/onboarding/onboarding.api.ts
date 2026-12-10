import { apiRequest } from "../service/api-handler";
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
