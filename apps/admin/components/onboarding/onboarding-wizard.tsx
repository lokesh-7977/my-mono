"use client";

import { useState } from "react";
import { FocusTopbar } from "@/components/shared/focus-topbar";
import { WEB_URL } from "@/lib/web-url";
import Sidebar from "./sidebar";
import { Button } from "@repo/ui/components/button";
import IdentityStep from "./identity-step";
import FormFooter from "./form-footer";
import RoleStep from "./role-step";
import ExperienceStep from "./experience-step";
import CertificateStep from "./certificate-step";
import { STEPS, STEP_METADATA } from "./onboarding-steps";
import { IDENTITY_DEFAULTS, toProfileInput, type IdentityValues } from "./identity.schema";
import { useUpdateOnboardingProfile } from "@/api/onboarding/onboarding.services";
import { useUser } from "@/lib/auth/auth-context";

/** The current step's <form id>, so the footer and Next buttons can submit it. */
const STEP_FORM_ID = "onboarding-step";

export function OnboardingWizard() {
    const [currentStep, setCurrentStep] = useState<number>(STEPS.IDENTITY);
    const [skippedSteps,] = useState<number[]>([]);
    const user = useUser();
    const saveProfile = useUpdateOnboardingProfile();
    // Kept here so values survive going Back and forward again (the API has no GET to reload them yet).
    const [identity, setIdentity] = useState<IdentityValues>(() => {
        const [firstName = "", ...rest] = (user.name ?? "").split(" ");
        // The session carries only name, email and photo; the rest needs GET /api/onboarding/profile
        // (apps/docs/checklists/onboarding/onboarding-profile-checklist.md §3).
        return { ...IDENTITY_DEFAULTS, firstName, lastName: rest.join(" "), email: user.email, avatarUrl: user.avatarUrl ?? "" };
    });
    /** Steps converted to react-hook-form submit their own form; the rest still just advance. */
    const stepHasForm = currentStep === STEPS.IDENTITY;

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

                        {currentStep === STEPS.IDENTITY && (
                            <IdentityStep
                                formId={STEP_FORM_ID}
                                defaultValues={identity}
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
                        {currentStep === STEPS.ROLE && <RoleStep />}
                        {currentStep === STEPS.EXPERIENCE && <ExperienceStep />}
                        {currentStep === STEPS.UPLOAD_CERTIFICATE && <CertificateStep />}
                        <FormFooter
                            formId={stepHasForm ? STEP_FORM_ID : undefined}
                            onContinue={stepHasForm ? undefined : handleNext}
                            onBack={currentStep === STEPS.IDENTITY ? undefined : handlePrevious}
                            pending={stepHasForm && saveProfile.isPending}
                            error={stepHasForm ? saveProfile.error?.message : null}
                        />

                    </div>
                </div>
                <div className="flex items-center gap-4 mt-10">
                    <Button
                        variant="outline"
                        disabled={currentStep === STEPS.IDENTITY}
                        onClick={handlePrevious}
                    >
                        Previous
                    </Button>
                    <Button
                        disabled={currentStep === STEPS.UPLOAD_CERTIFICATE || (stepHasForm && saveProfile.isPending)}
                        {...(stepHasForm ? { type: "submit" as const, form: STEP_FORM_ID } : { onClick: handleNext })}
                    >
                        Next
                    </Button>
                </div>
            </div>
        </div>
    </main>
}