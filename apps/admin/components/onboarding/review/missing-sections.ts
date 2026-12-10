import type { Certification, Experience, OnboardingProfile, VendorProfileDetail, VendorType } from "@/api/onboarding/onboarding.types";
import { identityFromProfile, identitySchema, type SessionUser } from "../identity.schema";
import { experienceFromSaved, experienceSchema } from "../experience.schema";
import { certificatesFromSaved, certificateSchema } from "../certificate.schema";
import type { StepSlug } from "../onboarding-steps";

export interface MissingSection {
    step: StepSlug;
    label: string;
}

/**
 * Steps whose saved data would not pass that step's own form rules, so the review page
 * knows whether the profile can be submitted. Same schemas as the steps: one source of truth.
 */
export function missingSections(saved: {
    profile: OnboardingProfile | undefined;
    user: SessionUser;
    vendor: VendorProfileDetail | null | undefined;
    experiences: Experience[] | undefined;
    documents: Certification[] | undefined;
}): MissingSection[] {
    const role = (saved.vendor?.vendorType ?? undefined) as VendorType | undefined;
    const checks: Array<[StepSlug, string, boolean]> = [
        ["identity", "Your details", identitySchema.safeParse(identityFromProfile(saved.profile, saved.user)).success],
        ["role", "Your role", role !== undefined],
        ["experience", "Your experience", experienceSchema.safeParse(experienceFromSaved(saved.vendor, saved.experiences?.[0])).success],
        // Missing required blocks are added blank, so they fail here.
        ["documents", "Required documents", role !== undefined && certificateSchema.safeParse(certificatesFromSaved(saved.documents ?? [], role)).success],
    ];
    return checks.filter(([, , complete]) => !complete).map(([step, label]) => ({ step, label }));
}
