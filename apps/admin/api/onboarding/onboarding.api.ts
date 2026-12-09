import { apiRequest } from "../service/api-handler";
import { onboardingEndpoints } from "./onboarding.endpoints";
import type { OnboardingProfile, UpdateOnboardingProfileInput } from "./onboarding.types";

/** Save the Identity step to the logged-in user's profile. */
export async function updateOnboardingProfile(input: UpdateOnboardingProfileInput, accessToken: string): Promise<OnboardingProfile> {
  return apiRequest<OnboardingProfile>({
    url: onboardingEndpoints.profile.endpoint,
    method: "PATCH",
    data: input,
    headers: { Authorization: `Bearer ${accessToken}` },
  });
}
