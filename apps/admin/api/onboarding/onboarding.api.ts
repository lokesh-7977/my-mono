import { apiRequest } from "../service/api-handler";
import { onboardingEndpoints } from "./onboarding.endpoints";
import type { CreateVendorProfileInput, OnboardingProfile, UpdateOnboardingProfileInput, VendorProfile } from "./onboarding.types";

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
