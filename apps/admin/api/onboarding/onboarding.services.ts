"use client";

import { useMutation } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth/auth-context";
import { createExperience, createVendorProfile, updateOnboardingProfile, updateVendorExpertise } from "./onboarding.api";
import type {
  CreateExperienceInput,
  CreateVendorProfileInput,
  Experience,
  OnboardingProfile,
  UpdateOnboardingProfileInput,
  UpdateVendorExpertiseInput,
  VendorExpertise,
  VendorProfile,
} from "./onboarding.types";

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

/** PATCH /api/onboarding/vendor-profile/expertise. Safe to repeat: it overwrites. */
export function useUpdateVendorExpertise() {
  const { getAccessToken } = useAuth();
  return useMutation<VendorExpertise, Error, UpdateVendorExpertiseInput>({
    mutationFn: async (input) => updateVendorExpertise(input, await getAccessToken()),
  });
}

/** POST /api/onboarding/experiences. Not idempotent: each call adds an experience. */
export function useCreateExperience() {
  const { getAccessToken } = useAuth();
  return useMutation<Experience, Error, CreateExperienceInput>({
    mutationFn: async (input) => createExperience(input, await getAccessToken()),
  });
}
