"use client";

import { useState } from "react";
import { toast } from "sonner";
import { FocusTopbar } from "@/components/shared/focus-topbar";
import { TrekStepper } from "./trek-stepper";
import { SuccessStep } from "./success-step";
import type { TrekItems } from "./trek-select-step";
import SelectTrekStep from "./steps/select-trek-step";
import BasicsStep from "./steps/basics-step";
import ItineraryStep from "./steps/itinerary-step";
import InclusionsStep from "./steps/inclusions-step";
import { SelectedTrekBanner } from "./selected-trek-banner";
import { STEP_LABELS, STEPS, TAB_STEPS, type Step } from "./trek-create-steps";

/** The current step's <form id>, submitted by its footer. */
const STEP_FORM_ID = "package-step";

/** Create a package: Select Trek creates the draft, then each step saves to it before moving on. */
export function TrekCreateWizard() {
  const [step, setStep] = useState<Step>("SELECT_TREK");
  const [draft, setDraft] = useState<{ id: string; trek: TrekItems } | null>(null);

  /** Steps check and save themselves before calling onNext, so moving is just setting the step. */
  const goTo = (target: Step) => setStep(target);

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
      {step === "SUCCESS" && draft && (
        <SuccessStep
          draftId={draft.id}
          trek={draft.trek}
          onAddAnother={() => {
            setDraft(null);
            setStep("SELECT_TREK");
          }}
        />
      )}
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
            <InclusionsStep
              formId={STEP_FORM_ID}
              draftId={draft.id}
              trek={draft.trek}
              onBack={() => goTo("ITINERARY")}
              onNext={() => goTo("SUCCESS")}
              // Same screen for now: both end as a draft until publishing without departures ships (checklist §7).
              onSaveDraft={() => goTo("SUCCESS")}
            />
          )}
        </div>
      )}
    </main>
  );
}
