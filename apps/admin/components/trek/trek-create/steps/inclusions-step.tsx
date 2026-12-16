"use client";

import { Button } from "@repo/ui/components/button";
import { usePackageDraft, usePublishPackage, useUpdatePackageInclusions } from "@/api/package/package.services";
import FormFooter from "@/components/shared/form-footer";
import { sameJson } from "@/lib/same-json";
import InclusionsForm from "../inclusions-form";
import { inclusionsFromDraft, inclusionsSaved, toInclusionsInput, type InclusionsValues } from "../inclusions.schema";
import type { DraftStepProps } from "./step-props";

/**
 * Inclusions & requirements, the last step: PATCHes /inclusions only when something changed. Save and
 * Publish then makes the package public (no departures needed); Save as Draft stops at a draft. If
 * publishing fails, the step is already saved, so trying again only publishes.
 */
export default function InclusionsStep({ formId, draftId, onNext, onBack }: DraftStepProps) {
    const draft = usePackageDraft(draftId);
    const save = useUpdatePackageInclusions(draftId);
    const publish = usePublishPackage(draftId);
    const pending = save.isPending || publish.isPending;
    const saved = inclusionsFromDraft(draft.data);

    const submit = async (values: InclusionsValues, intent: "draft" | "continue") => {
        const input = toInclusionsInput(values);
        save.reset();
        publish.reset();
        try {
            if (!inclusionsSaved(draft.data) || !sameJson(input, toInclusionsInput(saved))) await save.mutateAsync(input);
            if (intent === "continue") await publish.mutateAsync();
            onNext();
        } catch {
            // Shown from save.error or publish.error.
        }
    };

    return (
        <div className="w-full pb-24">
            <div className="mb-8">
                <h1 className="mb-2 font-bricolage-grotesque text-3xl font-bold text-foreground">Inclusion &amp; Requirements</h1>
                <p className="text-muted-foreground">Define what is covered in the package and what trekkers need to prepare.</p>
            </div>
            <div className="rounded-2xl border border-border/60 bg-white p-8 shadow-sm">
                <InclusionsForm formId={formId} defaultValues={saved} onSubmit={submit} />
                <FormFooter
                    formId={formId}
                    onBack={onBack}
                    pending={pending}
                    error={(save.error ?? publish.error)?.message}
                    submitLabel="Save and Publish"
                    secondaryAction={
                        <Button type="submit" form={formId} data-intent="draft" variant="outline" disabled={pending} className="h-11 cursor-pointer px-4">
                            Save as Draft
                        </Button>
                    }
                />
            </div>
        </div>
    );
}
