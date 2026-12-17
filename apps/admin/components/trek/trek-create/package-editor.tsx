"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@repo/ui/components/button";
import { usePackageDraft } from "@/api/package/package.services";
import { FocusTopbar } from "@/components/shared/focus-topbar";
import StepLoading from "@/components/shared/step-loading";
import { SelectedTrekBanner } from "./selected-trek-banner";
import BasicsStep from "./steps/basics-step";
import PricingStep from "./steps/pricing-step";
import InclusionsStep from "./steps/inclusions-step";
import ItineraryStep from "./steps/itinerary-step";
import { activityHref, STEP_LABELS, TAB_STEPS, wizardHref, type Step } from "./trek-create-steps";
import { trekFromDraft } from "./trek-select-step";
import { TrekStepper } from "./trek-stepper";
import { hasUnsavedChanges } from "./use-draft-form";

const STEP_FORM_ID = "package-edit";

/**
 * Edit a published package with the create wizard's own steps. They are all filled in by now, so the
 * tabs open in any order, and every save must be complete: it goes live at once.
 */
export function PackageEditor({ packageId }: { packageId: string }) {
  const router = useRouter();
  const pkg = usePackageDraft(packageId);
  const [step, setStep] = useState<Step>("BASICS");
  const backHref = activityHref(packageId);

  const openTab = (target: Step) => {
    if (target === step) return;
    if (hasUnsavedChanges(STEP_FORM_ID) && !window.confirm("Leave this tab without saving? Your changes to it will be lost.")) return;
    setStep(target);
  };
  const goBack = () => router.push(backHref);
  const saved = () => {
    toast.success("Changes saved");
    goBack();
  };

  const isDraft = pkg.data?.status === "DRAFT";
  const trek = pkg.data && !isDraft ? trekFromDraft(pkg.data) : null;
  const stepProps = { formId: STEP_FORM_ID, draftId: packageId, onBack: goBack };

  return (
    <main className="min-h-screen bg-surface/95">
      <FocusTopbar exitHref={backHref} />
      {pkg.isPending && <StepLoading label="Opening your package…" />}
      {(pkg.isError || isDraft) && (
        <div role="alert" className="mx-auto flex max-w-xl flex-col items-center gap-4 px-4 pt-32 text-center">
          <h1 className="font-bricolage-grotesque text-2xl font-bold text-foreground">{isDraft ? "This package is still a draft" : "We couldn't open this package"}</h1>
          <p className="text-muted-foreground">{pkg.error?.message ?? "Finish and publish it first."}</p>
          {isDraft ? (
            <Button asChild className="h-11 px-4"><Link href={wizardHref(packageId)}>Continue editing</Link></Button>
          ) : (
            <Button type="button" onClick={() => void pkg.refetch()} disabled={pkg.isFetching} className="h-11 px-4">Try again</Button>
          )}
        </div>
      )}
      {trek && (
        <div className="mx-auto max-w-4xl px-4 pt-11 sm:px-6 lg:px-8">
          <TrekStepper
            tabs={TAB_STEPS.map((tab) => STEP_LABELS[tab])}
            activeTab={STEP_LABELS[step]}
            onTabChange={(label) => openTab(TAB_STEPS.find((tab) => STEP_LABELS[tab] === label)!)}
            aside={<SelectedTrekBanner trek={trek} />}
          />
          {step === "BASICS" && <BasicsStep {...stepProps} trek={trek} onNext={saved} />}
          {/* Its editor saves by itself, so its button only leaves. */}
          {step === "ITINERARY" && <ItineraryStep {...stepProps} trek={trek} onNext={goBack} />}
          {step === "INCLUSIONS" && <InclusionsStep {...stepProps} trek={trek} onNext={saved} />}
          {step === "PRICING" && <PricingStep {...stepProps} trek={trek} onNext={saved} />}
        </div>
      )}
    </main>
  );
}
