"use client";

import { useExperiences, useSaveExperience, useUpdateVendorExpertise, useVendorProfile } from "@/api/onboarding/onboarding.services";
import { sameJson } from "@/lib/same-json";
import ExperienceForm from "../experience-form";
import FormFooter from "@/components/shared/form-footer";
import StepLoading from "@/components/shared/step-loading";
import { findRole } from "../onboarding-roles";
import { experienceFromSaved, toExperienceInput, toExpertiseInput, type ExperienceValues } from "../experience.schema";
import type { RoleValues } from "../role.schema";
import type { StepProps } from "./step-props";

/** Experience: expertise (on the vendor profile) plus the latest experience story; each is sent only when it changed. */
export default function ExperienceStep({ formId, onNext, onBack }: StepProps) {
    const profile = useVendorProfile();
    const experiences = useExperiences();
    const saveExpertise = useUpdateVendorExpertise();
    const saveStory = useSaveExperience();
    if (profile.isPending || experiences.isPending) return <StepLoading label="Loading your experience…" />;
    // Newest first: the step edits the latest one.
    const latest = experiences.data?.[0];
    const saved = experienceFromSaved(profile.data, latest);

    const submit = async (values: ExperienceValues) => {
        const expertise = toExpertiseInput(values);
        const story = toExperienceInput(values);
        try {
            if (!sameJson(expertise, toExpertiseInput(saved))) await saveExpertise.mutateAsync(expertise);
            if (!latest || !sameJson(story, toExperienceInput(saved))) await saveStory.mutateAsync({ id: latest?.id, input: story });
            onNext();
        } catch {
            // Shown from the mutation's error (e.g. 409 once staff have reviewed it).
        }
    };

    return <>
        <ExperienceForm formId={formId} defaultValues={saved} onSubmit={submit} role={findRole((profile.data?.vendorType ?? undefined) as RoleValues["vendorType"] | undefined)} onChangeRole={onBack ?? (() => undefined)} />
        <FormFooter
            formId={formId}
            onBack={onBack}
            pending={saveExpertise.isPending || saveStory.isPending}
            error={saveExpertise.error?.message ?? saveStory.error?.message}
        />
    </>;
}
