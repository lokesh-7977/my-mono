"use client";

import { useState, type ComponentType } from "react";
import { useRouter } from "next/navigation";
import { FocusTopbar } from "@/components/shared/focus-topbar";
import { WEB_URL } from "@/lib/web-url";
import Sidebar from "./sidebar";
import IdentityStep from "./steps/identity-step";
import RoleStep from "./steps/role-step";
import ExperienceStep from "./steps/experience-step";
import CertificateStep from "./steps/certificate-step";
import { ONBOARDING_REVIEW_PATH, STEPS, STEP_METADATA } from "./onboarding-steps";
import type { StepProps } from "./steps/step-props";

/** The current step's <form id>, so its footer button can submit it. */
const STEP_FORM_ID = "onboarding-step";

/** Each step loads and saves its own data; the wizard only moves between them. */
const STEP_COMPONENTS: Record<number, ComponentType<StepProps>> = {
    [STEPS.IDENTITY]: IdentityStep,
    [STEPS.ROLE]: RoleStep,
    [STEPS.EXPERIENCE]: ExperienceStep,
    [STEPS.UPLOAD_CERTIFICATE]: CertificateStep,
};

/** No step is skipped yet; the stepper already supports it. */
const SKIPPED_STEPS: number[] = [];
const LAST_STEP = Object.keys(STEPS).length;

/** Opens on initialStep (the review page's edit links pass one); after the last step it goes to the review page. */
export function OnboardingWizard({ initialStep = STEPS.IDENTITY }: { initialStep?: number }) {
    const router = useRouter();
    const [currentStep, setCurrentStep] = useState<number>(initialStep);
    const Step = STEP_COMPONENTS[currentStep];
    const meta = STEP_METADATA[currentStep as keyof typeof STEP_METADATA];

    const move = (direction: 1 | -1) => {
        if (direction === 1 && currentStep === LAST_STEP) return router.push(ONBOARDING_REVIEW_PATH);
        setCurrentStep((prev) => {
            let next = prev + direction;
            while (SKIPPED_STEPS.includes(next) && next > 1 && next < LAST_STEP) next += direction;
            return Math.min(Math.max(next, 1), LAST_STEP);
        });
    };

    return <main className="min-h-screen bg-surface/95 flex flex-col">
        {/* Not a vendor yet, so the dashboard is closed: exit to the main site. */}
        <FocusTopbar exitHref={WEB_URL} vendorTools={false} />
        <div className="flex flex-1 w-full mx-auto">
            <Sidebar currentStep={currentStep} skippedSteps={SKIPPED_STEPS} />
            <div className="flex flex-col flex-1 p-5">
                <div>
                    <h2 className="text-3xl font-bold">{meta.heading}</h2>
                    <p className="text-base mb-5 max-w-235">{meta.subheading}</p>
                    <div className="bg-white rounded-md max-w-226 w-full p-8 border border-border">
                        <Step
                            formId={STEP_FORM_ID}
                            onNext={() => move(1)}
                            onBack={currentStep === STEPS.IDENTITY ? undefined : () => move(-1)}
                        />
                    </div>
                </div>
            </div>
        </div>
    </main>
}
