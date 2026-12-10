"use client";

import { useState } from "react";
import { useCertifications, useSaveCertifications, useVendorProfile } from "@/api/onboarding/onboarding.services";
import type { VendorType } from "@/api/onboarding/onboarding.types";
import CertificateForm from "../certificate-form";
import FormFooter from "../form-footer";
import StepLoading from "./step-loading";
import { certificatesFromSaved, diffCertifications, hasChanges, type CertificateValues } from "../certificate.schema";
import type { StepProps } from "./step-props";

/**
 * Upload Certificate: starts from the saved documents and sends only the differences
 * (DELETE, PATCH, POST). The API refuses changes once onboarding is submitted (409);
 * Submit for Review lives on the preview page.
 */
export default function CertificateStep({ formId, onBack }: StepProps) {
    const profile = useVendorProfile();
    const certifications = useCertifications();
    const save = useSaveCertifications();
    /** Bumped after a save, so the form restarts from the refreshed list (new cards get their ids). */
    const [version, setVersion] = useState(0);
    const [saved, setSaved] = useState(false);
    if (profile.isPending || certifications.isPending) return <StepLoading label="Loading your documents…" />;
    const role = (profile.data?.vendorType ?? undefined) as VendorType | undefined;

    const submit = async (values: CertificateValues) => {
        setSaved(false);
        const changes = diffCertifications(certifications.data ?? [], values);
        if (hasChanges(changes)) {
            try {
                await save.mutateAsync(changes);
                setVersion((v) => v + 1);
            } catch {
                return; // shown from save.error; the form keeps the edits
            }
        }
        // The preview page (Submit for Review) comes next once it exists.
        setSaved(true);
    };

    return <>
        <CertificateForm key={version} formId={formId} defaultValues={certificatesFromSaved(certifications.data ?? [], role)} onSubmit={submit} role={role} />
        <FormFooter formId={formId} onBack={onBack} pending={save.isPending} error={save.error?.message} notice={saved ? "Your documents are saved." : null} />
    </>;
}
