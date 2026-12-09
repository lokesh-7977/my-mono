"use client";

import { useMutation } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth/auth-context";
import { createVendorProfile, updateOnboardingProfile } from "./onboarding.api";
import type { CreateVendorProfileInput, OnboardingProfile, UpdateOnboardingProfileInput, VendorProfile } from "./onboarding.types";

/** PATCH /api/onboarding/profile with a fresh token. Errors carry a message ready to show. */
export function useUpdateOnboardingProfile() {
  const { getAccessToken } = useAuth();
  return useMutation<OnboardingProfile, Error, UpdateOnboardingProfileInput>({
    mutationFn: async (input) => updateOnboardingProfile(input, await getAccessToken()),
  });
}

/** POST /api/onboarding/vendor-profile. A 409 means the profile already exists (ApiError.statusCode). */
export function useCreateVendorProfile() {
  const { getAccessToken } = useAuth();
  return useMutation<VendorProfile, Error, CreateVendorProfileInput>({
    mutationFn: async (input) => createVendorProfile(input, await getAccessToken()),
  });
}
