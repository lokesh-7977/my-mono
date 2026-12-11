"use client";

import { Button } from "@repo/ui/components/button";
import { usePackageDraft, useUpdatePackageInclusions } from "@/api/package/package.services";
import FormFooter from "@/components/shared/form-footer";
import { sameJson } from "@/lib/same-json";
import InclusionsForm from "../inclusions-form";
import { inclusionsFromDraft, inclusionsSaved, toInclusionsInput, type InclusionsValues } from "../inclusions.schema";
import type { DraftStepProps } from "./step-props";

/**
 * Inclusions & requirements, the last step: PATCHes /inclusions only when something changed. Save and
 * Continue is the way to publishing (once the API allows publishing without departures,
 * package-create-checklist.md §7, it will call POST /{id}/publish here); Save as Draft stops at a draft.
 */
export default function InclusionsStep({ formId, draftId, onNext, onBack, onSaveDraft }: DraftStepProps) {
    const draft = usePackageDraft(draftId);
    const save = useUpdatePackageInclusions(draftId);
    const saved = inclusionsFromDraft(draft.data);

    const submit = async (values: InclusionsValues, intent: "draft" | "continue") => {
        const done = intent === "draft" && onSaveDraft ? onSaveDraft : onNext;
        const input = toInclusionsInput(values);
        if (inclusionsSaved(draft.data) && sameJson(input, toInclusionsInput(saved))) return done();
        await save.mutateAsync(input).then(done, () => undefined); // error shown from save.error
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
                    pending={save.isPending}
                    error={save.error?.message}
                    // Publishes once the API allows it without departures (checklist §7); until then it saves a draft.
                    submitLabel="Save and Publish"
                    secondaryAction={
                        <Button type="submit" form={formId} data-intent="draft" variant="outline" disabled={save.isPending} className="h-11 cursor-pointer px-4">
                            Save as Draft
                        </Button>
                    }
                />
            </div>
        </div>
    );
}
