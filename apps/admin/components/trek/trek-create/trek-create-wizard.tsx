"use client";

import { useState } from "react";
import { useIsMutating } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@repo/ui/components/button";
import { packageSaveKey, usePackageDraft } from "@/api/package/package.services";
import { FocusTopbar } from "@/components/shared/focus-topbar";
import StepLoading from "@/components/shared/step-loading";
import { TrekStepper } from "./trek-stepper";
import { SuccessStep } from "./success-step";
import { trekFromDraft } from "./trek-select-step";
import SelectTrekStep from "./steps/select-trek-step";
import BasicsStep from "./steps/basics-step";
import ItineraryStep from "./steps/itinerary-step";
import InclusionsStep from "./steps/inclusions-step";
import PricingStep from "./steps/pricing-step";
import { submitAsDraft } from "./use-draft-form";
import { SelectedTrekBanner } from "./selected-trek-banner";
import { STEP_LABELS, STEPS, TAB_STEPS, resumeStep, wizardHref, type Step } from "./trek-create-steps";

/** The current step's <form id>, submitted by its footer. */
const STEP_FORM_ID = "package-step";

interface TrekCreateWizardProps {
  /** A draft to continue (?draft= in the URL); without one the wizard starts at Select Trek. */
  initialDraftId?: string;
}

/**
 * Create a package: Select Trek creates the draft, then each step saves to it before moving on.
 * The draft's id is kept in the URL, so a reload continues at the first unfinished step.
 */
export function TrekCreateWizard({ initialDraftId }: TrekCreateWizardProps) {
  const [draftId, setDraftId] = useState<string | null>(initialDraftId ?? null);
  const draft = usePackageDraft(draftId);
  const trek = draft.data ? trekFromDraft(draft.data) : null;
  /** null while a draft from the URL loads: then it opens on its first unfinished step. */
  const [step, setStep] = useState<Step | null>(initialDraftId ? null : "SELECT_TREK");
  // Once, when the draft arrives (adjusting state while rendering); later saves must not move the vendor.
  if (step === null && draft.data?.status === "DRAFT") setStep(resumeStep(draft.data));

  /** Work on a draft (or none) and show it in the URL without reloading the page. */
  const openDraft = (id: string | null, target: Step) => {
    setDraftId(id);
    setStep(target);
    window.history.replaceState(null, "", wizardHref(id));
  };

  /** Steps check and save themselves before calling onNext, so moving is just setting the step. */
  const goTo = (target: Step) => setStep(target);

  // Tabs can't skip ahead: each step saves (and checks) before moving on. Going back is always fine.
  const goToTab = (target: Step) => (step && STEPS.indexOf(target) > STEPS.indexOf(step) ? toast.error("Use Save and Continue to move on.") : goTo(target));

  // Published since, or cancelled: the wizard only continues drafts.
  const notADraft = step === null && draft.data !== undefined && draft.data.status !== "DRAFT";

  const saving = useIsMutating({ mutationKey: packageSaveKey }) > 0;
  // The itinerary has its own Save, in its editor; the other screens have nothing to save.
  const canSaveDraft = trek !== null && (step === "BASICS" || step === "INCLUSIONS" || step === "PRICING");

  return (
    <main className="min-h-screen bg-surface/95">
      <FocusTopbar onSaveDraft={canSaveDraft ? () => submitAsDraft(STEP_FORM_ID) : undefined} saving={saving} />
      {step !== "SELECT_TREK" && (draft.isError || notADraft) && (
        <div role="alert" className="mx-auto flex max-w-xl flex-col items-center gap-4 px-4 pt-32 text-center">
          <h1 className="font-bricolage-grotesque text-2xl font-bold text-foreground">{notADraft ? "This package is no longer a draft" : "We couldn't open this draft"}</h1>
          <p className="text-muted-foreground">{draft.error?.message ?? "It has already been published or closed, so it can't be continued here."}</p>
          <div className="flex gap-3">
            {draft.isError && (
              <Button type="button" onClick={() => void draft.refetch()} disabled={draft.isFetching} className="h-11 px-4">Try again</Button>
            )}
            <Button type="button" variant="outline" onClick={() => openDraft(null, "SELECT_TREK")} className="h-11 px-4">Start a new package</Button>
          </div>
        </div>
      )}
      {step !== "SELECT_TREK" && draft.isPending && <StepLoading label="Opening your draft…" />}
      {step === "SELECT_TREK" && (
        <SelectTrekStep draft={draftId && trek ? { id: draftId, trekId: trek.id } : null} onReady={(id) => openDraft(id, "BASICS")} />
      )}
      {step === "SUCCESS" && draftId && trek && (
        <SuccessStep draftId={draftId} trek={trek} onAddAnother={() => openDraft(null, "SELECT_TREK")} />
      )}
      {step && draftId && trek && TAB_STEPS.includes(step) && (
        <div className="mx-auto max-w-4xl px-4 pt-11 sm:px-6 lg:px-8">
          <TrekStepper
            tabs={TAB_STEPS.map((tab) => STEP_LABELS[tab])}
            activeTab={STEP_LABELS[step]}
            onTabChange={(label) => goToTab(TAB_STEPS.find((tab) => STEP_LABELS[tab] === label)!)}
            aside={<SelectedTrekBanner trek={trek} onChange={() => setStep("SELECT_TREK")} />}
          />
          {step === "BASICS" && (
            <BasicsStep formId={STEP_FORM_ID} draftId={draftId} trek={trek} onBack={() => setStep("SELECT_TREK")} onNext={() => goTo("ITINERARY")} />
          )}
          {step === "ITINERARY" && (
            <ItineraryStep formId={STEP_FORM_ID} draftId={draftId} trek={trek} onBack={() => goTo("BASICS")} onNext={() => goTo("INCLUSIONS")} />
          )}
          {step === "INCLUSIONS" && (
            <InclusionsStep formId={STEP_FORM_ID} draftId={draftId} trek={trek} onBack={() => goTo("ITINERARY")} onNext={() => goTo("PRICING")} />
          )}
          {step === "PRICING" && (
            <PricingStep formId={STEP_FORM_ID} draftId={draftId} trek={trek} onBack={() => goTo("INCLUSIONS")} onNext={() => goTo("SUCCESS")} />
          )}
        </div>
      )}
    </main>
  );
}
