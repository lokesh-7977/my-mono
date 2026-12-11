"use client";

import { useState } from "react";
import { toast } from "sonner";
import { FocusTopbar } from "@/components/shared/focus-topbar";
import { TrekStepper } from "./trek-stepper";
import ItineraryEditor, { type ItineraryItem, baseItem, isItemValid } from "./itinerary-editor";
import TrekItineraryStep from "./trek-itinerary-step";
import TrekInclusionStep from "./trek-inclusion-step";
import { SuccessStep } from "./success-step";
import type { TrekItems } from "./trek-select-step";
import SelectTrekStep from "./steps/select-trek-step";
import BasicsStep from "./steps/basics-step";
import { SelectedTrekBanner } from "./selected-trek-banner";
import { EMPTY_PACKAGE_DETAILS, STEP_LABELS, STEPS, TAB_STEPS, type PackageDetails, type Step } from "./trek-create-steps";

/** The Basics <form id>, submitted by its footer. */
const STEP_FORM_ID = "package-step";

const REQUIRED_FOR_ITINERARY = ["itinerary", "isMultiDayActivity"];
const REQUIRED_FOR_INCLUSIONS = ["inclusions", "pricing", "group_size", "fitness_description", "requirements"];

const validateItinerary = (data: PackageDetails) => {
  const missingFields = REQUIRED_FOR_ITINERARY.filter(field => {
    const val = data[field as keyof PackageDetails];
    if (field === "itinerary") {
      const itinerary = val as ItineraryItem[];
      if (itinerary.length < 3) return true;
      return itinerary.some(item => !isItemValid(item, data.isMultiDayActivity ? 'multi' : 'single'));
    }
    if (typeof val === "string") return val.trim() === "";
    return val === undefined || val === null;
  });

  if (missingFields.length > 0) {
    if (missingFields.includes("itinerary")) {
      const hasInvalidItem = data.itinerary.length >= 3 && data.itinerary.some(item => !isItemValid(item, data.isMultiDayActivity ? 'multi' : 'single'));
      if (data.itinerary.length < 3) return "Please add at least 3 itinerary items before navigating away.";
      if (hasInvalidItem) return "Please complete all required fields for every itinerary item (title, photo, description).";
    }
    return "Please fill out all required fields before navigating away.";
  }
  return null;
};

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
 * Itinerary and Inclusions still hold their values here until their own refactor.
 */
export function TrekCreateWizard() {
  const [step, setStep] = useState<Step>("SELECT_TREK");
  const [draft, setDraft] = useState<{ id: string; trek: TrekItems } | null>(null);
  const [isItineraryEditorOpen, setIsItineraryEditorOpen] = useState(false);
  const [packageDetails, setPackageDetails] = useState<PackageDetails>(EMPTY_PACKAGE_DETAILS);

  /** Go to a step. Moving forward from Itinerary or Inclusions checks them first (Basics checks itself on submit). */
  const goTo = (target: Step) => {
    const forward = STEPS.indexOf(target) > STEPS.indexOf(step);
    if (forward && target !== "ITINERARY") {
      const error = step === "ITINERARY" ? validateItinerary(packageDetails) : step === "INCLUSIONS" ? validateInclusions(packageDetails) : null;
      if (error) return toast.error(error);
    }
    if (target === "ITINERARY" && packageDetails.itinerary.length === 0) {
      setPackageDetails((prev) => ({ ...prev, itinerary: [baseItem(crypto.randomUUID(), prev.isMultiDayActivity ? "multi" : "single")] }));
      setIsItineraryEditorOpen(true);
    } else {
      setIsItineraryEditorOpen(false);
    }
    setStep(target);
  };

  // Tabs can't skip Basics: it has to save first.
  const goToTab = (target: Step) => (step === "BASICS" && target !== "BASICS" ? toast.error("Save the basics first.") : goTo(target));

  if (step === "ITINERARY" && isItineraryEditorOpen) {
    return (
      <main className="min-h-screen bg-surface/95">
        <ItineraryEditor
          items={packageDetails.itinerary}
          setItems={(action) => setPackageDetails((prev) => ({ ...prev, itinerary: typeof action === "function" ? action(prev.itinerary) : action }))}
          isMultiDayActivity={packageDetails.isMultiDayActivity}
          setIsMultiDayActivity={(value) => setPackageDetails((prev) => ({ ...prev, isMultiDayActivity: value }))}
          onSave={() => setIsItineraryEditorOpen(false)}
          onBack={() => setIsItineraryEditorOpen(false)}
        />
      </main>
    );
  }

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
            <TrekItineraryStep data={packageDetails} onBack={() => goTo("BASICS")} onNext={() => goTo("INCLUSIONS")} onOpenEditor={() => setIsItineraryEditorOpen(true)} />
          )}
          {step === "INCLUSIONS" && (
            <TrekInclusionStep data={packageDetails} requiredFields={REQUIRED_FOR_INCLUSIONS} onChange={setPackageDetails} onNext={() => goTo("SUCCESS")} onBack={() => goTo("ITINERARY")} />
          )}
        </div>
      )}
    </main>
  );
}
