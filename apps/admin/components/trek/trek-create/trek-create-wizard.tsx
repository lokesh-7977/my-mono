"use client";

import { useState } from "react";
import { toast } from "sonner";
import { FocusTopbar } from "@/components/shared/focus-topbar";
import { TrekStepper } from "./trek-stepper";
import TrekInclusionStep from "./trek-inclusion-step";
import { SuccessStep } from "./success-step";
import type { TrekItems } from "./trek-select-step";
import SelectTrekStep from "./steps/select-trek-step";
import BasicsStep from "./steps/basics-step";
import ItineraryStep from "./steps/itinerary-step";
import { SelectedTrekBanner } from "./selected-trek-banner";
import { EMPTY_PACKAGE_DETAILS, STEP_LABELS, STEPS, TAB_STEPS, type PackageDetails, type Step } from "./trek-create-steps";

/** The Basics <form id>, submitted by its footer. */
const STEP_FORM_ID = "package-step";

const REQUIRED_FOR_INCLUSIONS = ["inclusions", "pricing", "group_size", "fitness_description", "requirements"];

const validateInclusions = (data: PackageDetails) => {
  const missingFields = REQUIRED_FOR_INCLUSIONS.filter(field => {
    const val = data[field as keyof PackageDetails];
    if (field === "inclusions") {
      const incs = val as { item: string, status: 'yes' | 'no' }[];
      if (incs.length === 0) return true;
      return incs.some(inc => !inc.item.trim() || !inc.status);
    }
    if (field === "requirements") {
      const reqs = val as string[];
      if (reqs.length === 0) return true;
      return reqs.some(req => typeof req !== 'string' || !req.trim());
    }
    if (Array.isArray(val)) return val.length === 0;
    if (typeof val === "string") return val.trim() === "";
    return !val;
  });

  if (missingFields.length > 0) {
    if (missingFields.includes("inclusions") || missingFields.includes("requirements")) {
      return "Please ensure all added inclusions and requirements are fully filled out, or remove empty ones.";
    }
    return "Please fill out all required fields before finishing.";
  }
  return null;
};

/**
 * Create a package: Select Trek creates the draft, then each step saves to it.
 * Inclusions still holds its values here until its own refactor.
 */
export function TrekCreateWizard() {
  const [step, setStep] = useState<Step>("SELECT_TREK");
  const [draft, setDraft] = useState<{ id: string; trek: TrekItems } | null>(null);
  const [packageDetails, setPackageDetails] = useState<PackageDetails>(EMPTY_PACKAGE_DETAILS);

  /** Go to a step. Leaving Inclusions forward checks it first; Basics and Itinerary check themselves before calling onNext. */
  const goTo = (target: Step) => {
    const forward = STEPS.indexOf(target) > STEPS.indexOf(step);
    if (forward && step === "INCLUSIONS") {
      const error = validateInclusions(packageDetails);
      if (error) return toast.error(error);
    }
    setStep(target);
  };

  // Tabs can't skip ahead: each step saves (and checks) before moving on. Going back is always fine.
  const goToTab = (target: Step) => (STEPS.indexOf(target) > STEPS.indexOf(step) ? toast.error("Use Save and Continue to move on.") : goTo(target));

  return (
    <main className="min-h-screen bg-surface/95">
      <FocusTopbar />
      {step === "SELECT_TREK" && (
        <SelectTrekStep
          draft={draft && { id: draft.id, trekId: draft.trek.id }}
          onReady={(id, trek) => {
            setDraft({ id, trek });
            goTo("BASICS");
          }}
        />
      )}
      {step === "SUCCESS" && <SuccessStep />}
      {draft && TAB_STEPS.includes(step) && (
        <div className="mx-auto max-w-4xl px-4 pt-11 sm:px-6 lg:px-8">
          <TrekStepper
            tabs={TAB_STEPS.map((tab) => STEP_LABELS[tab])}
            activeTab={STEP_LABELS[step]}
            onTabChange={(label) => goToTab(TAB_STEPS.find((tab) => STEP_LABELS[tab] === label)!)}
            aside={<SelectedTrekBanner trek={draft.trek} onChange={() => setStep("SELECT_TREK")} />}
          />
          {step === "BASICS" && (
            <BasicsStep formId={STEP_FORM_ID} draftId={draft.id} trek={draft.trek} onBack={() => setStep("SELECT_TREK")} onNext={() => goTo("ITINERARY")} />
          )}
          {step === "ITINERARY" && (
            <ItineraryStep formId={STEP_FORM_ID} draftId={draft.id} trek={draft.trek} onBack={() => goTo("BASICS")} onNext={() => goTo("INCLUSIONS")} />
          )}
          {step === "INCLUSIONS" && (
            <TrekInclusionStep data={packageDetails} requiredFields={REQUIRED_FOR_INCLUSIONS} onChange={setPackageDetails} onNext={() => goTo("SUCCESS")} onBack={() => goTo("ITINERARY")} />
          )}
        </div>
      )}
    </main>
  );
}
