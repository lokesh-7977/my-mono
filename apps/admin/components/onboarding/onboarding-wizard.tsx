"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { FocusTopbar } from "@/components/shared/focus-topbar";
import { WEB_URL } from "@/lib/web-url";
import Sidebar from "./sidebar";
import IdentityStep from "./identity-step";
import FormFooter from "./form-footer";
import RoleStep from "./role-step";
import ExperienceStep from "./experience-step";
import CertificateStep from "./certificate-step";
import { STEPS, STEP_METADATA } from "./onboarding-steps";
import { identityFromProfile, toProfileInput, type IdentityValues } from "./identity.schema";
import { useCreateCertification, useCreateExperience, useCreateVendorProfile, useOnboardingProfile, useUpdateOnboardingProfile, useUpdateVendorExpertise } from "@/api/onboarding/onboarding.services";
import { ApiError } from "@/api/service/api-handler";
import { ROLE_DEFAULTS, type RoleValues } from "./role.schema";
import { findRole } from "./onboarding-roles";
import { toCertificationInput, withRequiredDocuments, type CertificateValues } from "./certificate.schema";
import { EXPERIENCE_DEFAULTS, toExperienceInput, toExpertiseInput, type ExperienceValues } from "./experience.schema";
import { useUser } from "@/lib/auth/auth-context";

/** The current step's <form id>, so the footer button can submit it. */
const STEP_FORM_ID = "onboarding-step";

/** Until the API can read and change the role (onboarding-profile-checklist.md §4). */
const ROLE_UNCONFIRMED_NOTICE =
    "You chose a role on an earlier visit, and it can't be changed here yet. If this isn't the role you picked then, contact us and we'll update it.";

export function OnboardingWizard() {
    const [currentStep, setCurrentStep] = useState<number>(STEPS.IDENTITY);
    const [skippedSteps,] = useState<number[]>([]);
    const user = useUser();
    const saveProfile = useUpdateOnboardingProfile();
    const createVendor = useCreateVendorProfile();
    const [role, setRole] = useState<Partial<RoleValues>>(ROLE_DEFAULTS);
    /** The role saved to the API in this visit. The API can only create it, not change it. */
    const [savedRole, setSavedRole] = useState<RoleValues["vendorType"] | null>(null);
    const [roleError, setRoleError] = useState<string | null>(null);
    /** The profile already existed (409), so the stored role may differ from the one picked now. */
    const [roleUnconfirmed, setRoleUnconfirmed] = useState(false);
    const saveExpertise = useUpdateVendorExpertise();
    const createExperience = useCreateExperience();
    const [experience, setExperience] = useState<ExperienceValues>(EXPERIENCE_DEFAULTS);
    /** The experience posted in this visit (description + photos), so Back and Continue don't post it twice. */
    const [savedExperience, setSavedExperience] = useState<string | null>(null);
    const [experienceError, setExperienceError] = useState<string | null>(null);
    const createCertification = useCreateCertification();
    const [certificates, setCertificates] = useState<CertificateValues>({ documents: [] });
    /** Documents posted in this visit (row id → what was sent), so Back and Continue don't post them twice. */
    const [savedDocuments, setSavedDocuments] = useState<Record<string, string>>({});
    const [certificatesError, setCertificatesError] = useState<string | null>(null);
    const [certificatesNotice, setCertificatesNotice] = useState<string | null>(null);
    // Saved profile, to prefill the Identity step after a reload or a later visit.
    const savedProfile = useOnboardingProfile();
    /** What the vendor submitted in this visit; until then the step starts from the saved profile (or the session). */
    const [identity, setIdentity] = useState<IdentityValues | null>(null);
    const identityDefaults = identity ?? identityFromProfile(savedProfile.data, user);
    /** Steps converted to react-hook-form submit their own form; the rest still just advance. */
    const stepHasForm = ([STEPS.IDENTITY, STEPS.ROLE, STEPS.EXPERIENCE, STEPS.UPLOAD_CERTIFICATE] as number[]).includes(currentStep);
    const stepSaving =
        currentStep === STEPS.IDENTITY ? saveProfile.isPending
            : currentStep === STEPS.ROLE ? createVendor.isPending
                : currentStep === STEPS.EXPERIENCE ? saveExpertise.isPending || createExperience.isPending
                    : currentStep === STEPS.UPLOAD_CERTIFICATE && createCertification.isPending;
    const stepError =
        currentStep === STEPS.IDENTITY ? saveProfile.error?.message
            : currentStep === STEPS.ROLE ? roleError
                : currentStep === STEPS.EXPERIENCE ? experienceError
                    : currentStep === STEPS.UPLOAD_CERTIFICATE ? certificatesError : null;

    const saveRole = async (values: RoleValues) => {
        setRole(values);
        setRoleError(null);
        if (savedRole === values.vendorType) return handleNext();
        if (savedRole) {
            setRoleError("Your role is already saved and can't be changed yet. Contact us if you picked the wrong one.");
            return;
        }
        try {
            await createVendor.mutateAsync({ vendorType: values.vendorType, experienceYears: 0 });
        } catch (err) {
            // 409: created on an earlier visit. Without GET /onboarding/vendor-profile we can't tell which role
            // was saved, so carry on (apps/docs/checklists/onboarding/onboarding-profile-checklist.md).
            if (!(err instanceof ApiError && err.statusCode === 409)) {
                setRoleError(err instanceof Error ? err.message : "Could not save your role. Try again.");
                return;
            }
            setRoleUnconfirmed(true);
        }
        setSavedRole(values.vendorType);
        handleNext();
    };

    const saveExperience = async (values: ExperienceValues) => {
        setExperience(values);
        setExperienceError(null);
        const post = toExperienceInput(values);
        const signature = JSON.stringify(post);
        if (savedExperience && savedExperience !== signature) {
            // No edit endpoint yet: a second POST would add a duplicate experience.
            setExperienceError("Your adventure is already saved and can't be edited yet. Contact us if you need to change it.");
            return;
        }
        try {
            // Overwrites, so it is safe to send again when coming back to this step.
            await saveExpertise.mutateAsync(toExpertiseInput(values));
            if (!savedExperience) {
                await createExperience.mutateAsync(post);
                setSavedExperience(signature);
            }
            handleNext();
        } catch (err) {
            setExperienceError(err instanceof Error ? err.message : "Could not save your experience. Try again.");
        }
    };

    /**
     * Post each new document. There is no edit or delete endpoint yet (onboarding-profile-checklist.md §6),
     * so a saved document can't be changed or removed in this visit. Submitting for review is on the preview page.
     */
    const saveCertificates = async (values: CertificateValues) => {
        setCertificates(values);
        setCertificatesError(null);
        setCertificatesNotice(null);
        const rows = values.documents.map((doc) => ({ doc, body: toCertificationInput(doc) }));
        const changed = rows.filter(({ doc, body }) => savedDocuments[doc.id] && savedDocuments[doc.id] !== JSON.stringify(body));
        const removed = Object.keys(savedDocuments).filter((id) => !values.documents.some((doc) => doc.id === id));
        if (changed.length > 0 || removed.length > 0) {
            setCertificatesError("Some documents are already saved and can't be edited or removed yet. Contact us if one needs changing.");
            return;
        }
        // One at a time, recording each success, so a failure halfway doesn't post the earlier ones again on retry.
        for (const { doc, body } of rows.filter(({ doc }) => !savedDocuments[doc.id])) {
            try {
                await createCertification.mutateAsync(body);
                setSavedDocuments((prev) => ({ ...prev, [doc.id]: JSON.stringify(body) }));
            } catch (err) {
                const message = err instanceof Error ? err.message : "Try again.";
                setCertificatesError(`Could not save "${doc.name}": ${message}`);
                return;
            }
        }
        // The preview page (Submit for Review) comes next once it exists.
        setCertificatesNotice("Your documents are saved.");
    };

    const handlePrevious = () => {
        setCurrentStep(prev => {
            let next = prev - 1;
            while (skippedSteps.includes(next) && next > 0) next--;
            return next;
        });
    };

    const handleNext = () => {
        setCurrentStep(prev => {
            let next = prev + 1;
            while (skippedSteps.includes(next) && next <= Object.keys(STEPS).length) next++;
            return next;
        });
    };

    return <main className="min-h-screen bg-surface/95 flex flex-col">
        {/* Not a vendor yet, so the dashboard is closed: exit to the main site. */}
        <FocusTopbar exitHref={WEB_URL} vendorTools={false} />
        <div className="flex flex-1 w-full mx-auto">
            <Sidebar currentStep={currentStep} skippedSteps={skippedSteps} />
            <div className="flex flex-col flex-1 p-5">
                <div>
                    <h2 className="text-3xl font-bold">
                        {STEP_METADATA[currentStep as keyof typeof STEP_METADATA].heading}
                    </h2>
                    <p className="text-base mb-5 max-w-235">
                        {STEP_METADATA[currentStep as keyof typeof STEP_METADATA].subheading}
                    </p>
                    <div className="bg-white rounded-md max-w-226 w-full p-8 border border-border">

                        {currentStep === STEPS.IDENTITY && savedProfile.isPending && (
                            <div className="flex h-60 items-center justify-center gap-2 text-sm text-foreground/60" role="status">
                                <Loader2 className="size-4 animate-spin" />
                                Loading your details…
                            </div>
                        )}
                        {/* Mounted once the profile has loaded (or failed: then it starts from the session), so the form starts filled in. */}
                        {currentStep === STEPS.IDENTITY && !savedProfile.isPending && (
                            <IdentityStep
                                formId={STEP_FORM_ID}
                                defaultValues={identityDefaults}
                                onSubmit={async (values) => {
                                    setIdentity(values);
                                    try {
                                        await saveProfile.mutateAsync(toProfileInput(values));
                                        handleNext();
                                    } catch {
                                        // Shown by FormFooter via saveProfile.error.
                                    }
                                }}
                            />
                        )}
                        {currentStep === STEPS.ROLE && <RoleStep formId={STEP_FORM_ID} defaultValues={role} onSubmit={saveRole} />}
                        {currentStep === STEPS.EXPERIENCE && (
                            <ExperienceStep
                                formId={STEP_FORM_ID}
                                defaultValues={experience}
                                onSubmit={saveExperience}
                                role={findRole(role.vendorType)}
                                roleNotice={roleUnconfirmed ? ROLE_UNCONFIRMED_NOTICE : undefined}
                                onChangeRole={handlePrevious}
                            />
                        )}
                        {currentStep === STEPS.UPLOAD_CERTIFICATE && (
                            <CertificateStep formId={STEP_FORM_ID} defaultValues={withRequiredDocuments(certificates, role.vendorType)} onSubmit={saveCertificates} role={role.vendorType} />
                        )}
                        <FormFooter
                            formId={stepHasForm ? STEP_FORM_ID : undefined}
                            onContinue={stepHasForm ? undefined : handleNext}
                            onBack={currentStep === STEPS.IDENTITY ? undefined : handlePrevious}
                            pending={stepSaving}
                            error={stepError}
                            notice={currentStep === STEPS.UPLOAD_CERTIFICATE ? certificatesNotice : null}
                        />

                    </div>
                </div>
            </div>
        </div>
    </main>
}