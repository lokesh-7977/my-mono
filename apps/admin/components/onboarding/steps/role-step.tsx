"use client";

import { useSaveVendorRole, useVendorProfile } from "@/api/onboarding/onboarding.services";
import { ROLE_EDITABLE_STATUSES } from "@/api/onboarding/onboarding.types";
import RoleForm from "../role-form";
import FormFooter from "@/components/shared/form-footer";
import StepLoading from "@/components/shared/step-loading";
import { ROLE_DEFAULTS, type RoleValues } from "../role.schema";
import type { StepProps } from "./step-props";

/** Role: POST the first pick, PATCH a change while the profile is a draft, otherwise just continue. */
export default function RoleStep({ formId, onNext, onBack }: StepProps) {
    const profile = useVendorProfile();
    const save = useSaveVendorRole();
    if (profile.isPending) return <StepLoading label="Loading your role…" />;
    const saved = profile.data?.vendorType as RoleValues["vendorType"] | undefined;
    const locked = profile.data ? !ROLE_EDITABLE_STATUSES.includes(profile.data.verificationStatus) : false;

    const submit = async ({ vendorType }: RoleValues) => {
        if (locked || vendorType === saved) return onNext();
        await save.mutateAsync({ vendorType, exists: profile.data != null }).then(onNext, () => undefined);
    };

    return <>
        <RoleForm formId={formId} defaultValues={saved ? { vendorType: saved } : ROLE_DEFAULTS} onSubmit={submit} locked={locked} />
        <FormFooter formId={formId} onBack={onBack} pending={save.isPending} error={save.error?.message} />
    </>;
}
