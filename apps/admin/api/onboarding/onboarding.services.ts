"use client";

import { useMutation } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth/auth-context";
import { updateOnboardingProfile } from "./onboarding.api";
import type { OnboardingProfile, UpdateOnboardingProfileInput } from "./onboarding.types";

/** PATCH /api/onboarding/profile with a fresh token. Errors carry a message ready to show. */
export function useUpdateOnboardingProfile() {
  const { getAccessToken } = useAuth();
  return useMutation<OnboardingProfile, Error, UpdateOnboardingProfileInput>({
    mutationFn: async (input) => updateOnboardingProfile(input, await getAccessToken()),
  });
}
