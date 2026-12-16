"use client";

import { useCertifications, useSaveCertifications, useVendorProfile } from "@/api/onboarding/onboarding.services";
import type { VendorType } from "@/api/onboarding/onboarding.types";
import CertificateForm from "../certificate-form";
import FormFooter from "@/components/shared/form-footer";
import StepLoading from "@/components/shared/step-loading";
import { certificatesFromSaved, diffCertifications, hasChanges, type CertificateValues } from "../certificate.schema";
import type { StepProps } from "./step-props";

/**
 * Upload Certificate: starts from the saved documents and sends only the differences
 * (DELETE, PATCH, POST), then moves on to the review page, where the vendor submits.
 * The API refuses changes once onboarding is submitted (409).
 */
export default function CertificateStep({ formId, onNext, onBack }: StepProps) {
    const profile = useVendorProfile();
    const certifications = useCertifications();
    const save = useSaveCertifications();
    if (profile.isPending || certifications.isPending) return <StepLoading label="Loading your documents…" />;
    const role = (profile.data?.vendorType ?? undefined) as VendorType | undefined;

    const submit = async (values: CertificateValues) => {
        const changes = diffCertifications(certifications.data ?? [], values);
        if (hasChanges(changes)) {
            try {
                await save.mutateAsync(changes);
            } catch {
                return; // shown from save.error; the form keeps the edits
            }
        }
        // On to the review page, where the vendor submits.
        onNext();
    };

    return <>
        <CertificateForm formId={formId} defaultValues={certificatesFromSaved(certifications.data ?? [], role)} onSubmit={submit} role={role} />
        <FormFooter formId={formId} onBack={onBack} pending={save.isPending} error={save.error?.message} />
    </>;
}
