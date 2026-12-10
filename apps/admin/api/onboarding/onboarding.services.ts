"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth/auth-context";
import { createCertification, createExperience, createVendorProfile, getOnboardingProfile, updateOnboardingProfile, updateVendorExpertise } from "./onboarding.api";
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

const profileKey = [onboardingEndpoints.profile.key];

/** GET /api/onboarding/profile: what the vendor saved so far, to prefill the Identity step. */
export function useOnboardingProfile() {
  const { getAccessToken } = useAuth();
  return useQuery({ queryKey: profileKey, queryFn: async () => getOnboardingProfile(await getAccessToken()) });
}

/** PATCH /api/onboarding/profile with a fresh token. The response replaces the cached profile. Errors carry a message ready to show. */
export function useUpdateOnboardingProfile() {
  const { getAccessToken } = useAuth();
  const queryClient = useQueryClient();
  return useMutation<OnboardingProfile, Error, UpdateOnboardingProfileInput>({
    mutationFn: async (input) => updateOnboardingProfile(input, await getAccessToken()),
    onSuccess: (profile) => queryClient.setQueryData(profileKey, profile),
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

/** POST /api/onboarding/certifications. Not idempotent: each call adds a document. */
export function useCreateCertification() {
  const { getAccessToken } = useAuth();
  return useMutation<Certification, Error, CreateCertificationInput>({
    mutationFn: async (input) => createCertification(input, await getAccessToken()),
  });
}
