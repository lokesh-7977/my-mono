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

export function OnboardingWizard() {
    const [currentStep, setCurrentStep] = useState<number>(STEPS.IDENTITY);
    const [skippedSteps,] = useState<number[]>([]);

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

    return <main className="min-h-screen bg-[#F6F8F6F2] flex flex-col">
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

                        {currentStep === STEPS.IDENTITY && <IdentityStep />}
                        {currentStep === STEPS.ROLE && <RoleStep />}
                        {currentStep === STEPS.EXPERIENCE && <ExperienceStep />}
                        {currentStep === STEPS.UPLOAD_CERTIFICATE && <CertificateStep />}
                        <FormFooter />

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
                        disabled={currentStep === STEPS.UPLOAD_CERTIFICATE}
                        onClick={handleNext}
                    >
                        Next
                    </Button>
                </div>
            </div>
        </div>
    </main>
}