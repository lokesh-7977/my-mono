"use client";

import { useOnboardingProfile, useUpdateOnboardingProfile } from "@/api/onboarding/onboarding.services";
import { useUser } from "@/lib/auth/auth-context";
import { sameJson } from "@/lib/same-json";
import IdentityForm from "../identity-form";
import FormFooter from "@/components/shared/form-footer";
import StepLoading from "@/components/shared/step-loading";
import { identityFromProfile, toProfileInput, type IdentityValues } from "../identity.schema";
import type { StepProps } from "./step-props";

/** Identity: starts from the saved profile (or the session), PATCHes it only when something changed. */
export default function IdentityStep({ formId, onNext, onBack }: StepProps) {
    const user = useUser();
    const profile = useOnboardingProfile();
    const save = useUpdateOnboardingProfile();
    // On failure it starts from the session instead.
    if (profile.isPending) return <StepLoading label="Loading your details…" />;
    const saved = identityFromProfile(profile.data, user);

    const submit = async (values: IdentityValues) => {
        const input = toProfileInput(values);
        if (sameJson(input, toProfileInput(saved))) return onNext();
        await save.mutateAsync(input).then(onNext, () => undefined); // error shown from save.error
    };

    return <>
        <IdentityForm formId={formId} defaultValues={saved} onSubmit={submit} />
        <FormFooter formId={formId} onBack={onBack} pending={save.isPending} error={save.error?.message} />
    </>;
}
