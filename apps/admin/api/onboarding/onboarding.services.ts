"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth/auth-context";
import { createCertification, createExperience, deleteCertification, getCertifications, updateCertification, getExperiences, updateExperience, createVendorProfile, getOnboardingProfile, getVendorProfile, updateOnboardingProfile, updateVendorExpertise, updateVendorRole, submitOnboarding } from "./onboarding.api";
import { onboardingEndpoints } from "./onboarding.endpoints";
import type {
  CreateCertificationInput,
  CreateExperienceInput,
  Experience,
  OnboardingProfile,
  UpdateOnboardingProfileInput,
  UpdateVendorExpertiseInput,
  VendorExpertise,
  VendorProfile,
  VendorProfileDetail,
  VendorType,
} from "./onboarding.types";

const profileKey = [onboardingEndpoints.profile.key];
const vendorProfileKey = [onboardingEndpoints.vendorProfile.key];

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

/** PATCH /api/onboarding/vendor-profile/expertise. Safe to repeat: it overwrites. */
export function useUpdateVendorExpertise() {
  const { getAccessToken } = useAuth();
  const queryClient = useQueryClient();
  return useMutation<VendorExpertise, Error, UpdateVendorExpertiseInput>({
    mutationFn: async (input) => updateVendorExpertise(input, await getAccessToken()),
    onSuccess: (expertise) =>
      queryClient.setQueryData<VendorProfileDetail | null>(vendorProfileKey, (current) =>
        current ? { ...current, experienceYears: expertise.experienceYears, treksLed: expertise.treksLed, regionsWorkedIn: expertise.regionsWorkedIn } : current,
      ),
  });
}

const experiencesKey = [onboardingEndpoints.experiences.key];

/** GET /api/onboarding/experiences: newest first; the step edits the latest one. */
export function useExperiences() {
  const { getAccessToken } = useAuth();
  return useQuery({ queryKey: experiencesKey, queryFn: async () => getExperiences(await getAccessToken()) });
}

/** Save the latest experience: PATCH it when it exists, POST otherwise. Refreshes the cached list. */
export function useSaveExperience() {
  const { getAccessToken } = useAuth();
  const queryClient = useQueryClient();
  return useMutation<Experience, Error, { id?: string; input: CreateExperienceInput }>({
    mutationFn: async ({ id, input }) => {
      const token = await getAccessToken();
      return id ? updateExperience(id, input, token) : createExperience(input, token);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: experiencesKey }),
  });
}

const certificationsKey = [onboardingEndpoints.certifications.key];

/** GET /api/onboarding/certifications: the documents saved so far. */
export function useCertifications() {
  const { getAccessToken } = useAuth();
  return useQuery({ queryKey: certificationsKey, queryFn: async () => getCertifications(await getAccessToken()) });
}

/** One save of the Upload Certificate step: new documents, changed ones (by id) and removed ones. */
export interface CertificationChanges {
  create: Array<{ label: string; input: CreateCertificationInput }>;
  update: Array<{ label: string; id: string; input: CreateCertificationInput }>;
  remove: Array<{ label: string; id: string }>;
}

/**
 * Apply the changes one request at a time, then refresh the cached list (also
 * after a failure, so a retry only redoes what didn't save). Errors name the
 * document, e.g. 'Could not save "PAN Card": …'.
 */
export function useSaveCertifications() {
  const { getAccessToken } = useAuth();
  const queryClient = useQueryClient();
  return useMutation<void, Error, CertificationChanges>({
    mutationFn: async ({ create, update, remove }) => {
      const run = async (label: string, verb: string, request: (token: string) => Promise<unknown>) => {
        try {
          await request(await getAccessToken());
        } catch (err) {
          throw new Error(`Could not ${verb} "${label}": ${err instanceof Error ? err.message : "try again."}`);
        }
      };
      for (const item of remove) await run(item.label, "remove", (token) => deleteCertification(item.id, token));
      for (const item of update) await run(item.label, "save", (token) => updateCertification(item.id, item.input, token));
      for (const item of create) await run(item.label, "save", (token) => createCertification(item.input, token));
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: certificationsKey }),
  });
}


/** GET /api/onboarding/vendor-profile: null until the vendor has picked a role. */
export function useVendorProfile() {
  const { getAccessToken } = useAuth();
  return useQuery({ queryKey: vendorProfileKey, queryFn: async () => getVendorProfile(await getAccessToken()) });
}

/**
 * Save the role: POST the first time, PATCH when it changes (only while the
 * profile is DRAFT or REJECTED). Refreshes the cached vendor profile.
 */
export function useSaveVendorRole() {
  const { getAccessToken } = useAuth();
  const queryClient = useQueryClient();
  return useMutation<VendorProfile, Error, { vendorType: VendorType; exists: boolean }>({
    mutationFn: async ({ vendorType, exists }) => {
      const token = await getAccessToken();
      return exists ? updateVendorRole(vendorType, token) : createVendorProfile({ vendorType }, token);
    },
    onSuccess: (profile) =>
      queryClient.setQueryData<VendorProfileDetail | null>(vendorProfileKey, (current) =>
        current ? { ...current, vendorType: profile.vendorType } : undefined,
      ),
    // First save: the cache held null, so load the full profile.
    onSettled: (_profile, _error, { exists }) => (exists ? undefined : queryClient.invalidateQueries({ queryKey: vendorProfileKey })),
  });
}

/** POST /api/onboarding/submit, then reload the vendor profile (its status becomes PENDING, which locks editing). */
export function useSubmitOnboarding() {
  const { getAccessToken } = useAuth();
  const queryClient = useQueryClient();
  return useMutation<void, Error, void>({
    mutationFn: async () => submitOnboarding(await getAccessToken()),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: vendorProfileKey }),
  });
}
