"use client";

import { toast } from "sonner";
import { usePackageDraft, useUpdatePackageInclusions } from "@/api/package/package.services";
import FormFooter from "@/components/shared/form-footer";
import { sameJson } from "@/lib/same-json";
import InclusionsForm from "../inclusions-form";
import { inclusionsFromDraft, inclusionsSaved, toInclusionsInput, type InclusionsValues } from "../inclusions.schema";
import type { SubmitIntent } from "../use-draft-form";
import type { DraftStepProps } from "./step-props";

/** Highlights & inclusions: PATCHes /inclusions only when something changed. Save Draft (top bar) saves and stays. */
export default function InclusionsStep({ formId, draftId, onNext, onBack }: DraftStepProps) {
    const draft = usePackageDraft(draftId);
    const save = useUpdatePackageInclusions(draftId);
    const saved = inclusionsFromDraft(draft.data);

    const submit = async (values: InclusionsValues, intent: SubmitIntent) => {
        const input = toInclusionsInput(values);
        if (intent === "draft") {
            return save.mutate(input, { onSuccess: () => toast.success("Draft saved"), onError: (error) => toast.error(error.message) });
        }
        if (inclusionsSaved(draft.data) && sameJson(input, toInclusionsInput(saved))) return onNext();
        await save.mutateAsync(input).then(onNext, () => undefined); // error shown from save.error
    };

    return (
        <div className="w-full pb-24">
            <div className="mb-8">
                <h1 className="mb-2 font-bricolage-grotesque text-3xl font-bold text-foreground">Highlights &amp; Inclusions</h1>
                <p className="text-muted-foreground">Show what makes your trek special, what is covered, and what trekkers need to prepare.</p>
            </div>
            <div className="rounded-2xl border border-border/60 bg-white p-8 shadow-sm">
                <InclusionsForm formId={formId} defaultValues={saved} onSubmit={submit} />
                <FormFooter
                    formId={formId}
                    onBack={onBack}
                    pending={save.isPending}
                    error={save.error?.message}
                    submitLabel={draft.data?.status === "DRAFT" ? undefined : "Save changes"}
                />
            </div>
        </div>
    );
}
