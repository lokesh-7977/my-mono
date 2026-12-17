"use client";

import { toast } from "sonner";
import { usePackageDraft, usePublishPackage, useUpdatePackageInclusions } from "@/api/package/package.services";
import FormFooter from "@/components/shared/form-footer";
import { sameJson } from "@/lib/same-json";
import PricingForm from "../pricing-form";
import { pricingFromDraft, storesParticipants, toPricingInput, type PricingValues } from "../pricing.schema";
import type { SubmitIntent } from "../use-draft-form";
import type { DraftStepProps } from "./step-props";

/**
 * Pricing, the last step: PATCHes /inclusions (the API keeps these fields there) only when
 * something changed. Save and Publish then makes the package public (no departures needed); Save Draft
 * (top bar) saves and stays. If publishing fails, the step is already saved, so trying again only
 * publishes. On a package published before (PackageEditor), it only saves.
 */
export default function PricingStep({ formId, draftId, onNext, onBack }: DraftStepProps) {
    const draft = usePackageDraft(draftId);
    const save = useUpdatePackageInclusions(draftId);
    const publish = usePublishPackage(draftId);
    const isDraft = draft.data?.status === "DRAFT";
    const stored = storesParticipants(draft.data);
    const saved = pricingFromDraft(draft.data);

    const submit = async (values: PricingValues, intent: SubmitIntent) => {
        const input = toPricingInput(values, stored);
        save.reset();
        publish.reset();
        if (intent === "draft") {
            return save.mutate(input, { onSuccess: () => toast.success("Draft saved"), onError: (error) => toast.error(error.message) });
        }
        try {
            if (!sameJson(input, toPricingInput(saved, stored))) await save.mutateAsync(input);
            if (isDraft) await publish.mutateAsync();
            onNext();
        } catch {
            // Shown from save.error or publish.error.
        }
    };

    return (
        <div className="w-full pb-24">
            <div className="mb-8">
                <h1 className="mb-2 font-bricolage-grotesque text-3xl font-bold text-foreground">Pricing</h1>
                <p className="text-muted-foreground">Choose who can join, and the price and group size your departures start from.</p>
            </div>
            <div className="rounded-2xl border border-border/60 bg-white p-8 shadow-sm">
                <PricingForm formId={formId} defaultValues={saved} childrenNotSaved={!stored} onSubmit={submit} />
                <FormFooter
                    formId={formId}
                    onBack={onBack}
                    pending={save.isPending || publish.isPending}
                    error={(save.error ?? publish.error)?.message}
                    submitLabel={isDraft ? "Save and Publish" : "Save changes"}
                />
            </div>
        </div>
    );
}
