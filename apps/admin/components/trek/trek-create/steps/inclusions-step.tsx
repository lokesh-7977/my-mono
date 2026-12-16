"use client";

import { toast } from "sonner";
import { usePackageDraft, usePublishPackage, useUpdatePackageInclusions } from "@/api/package/package.services";
import FormFooter from "@/components/shared/form-footer";
import { sameJson } from "@/lib/same-json";
import InclusionsForm from "../inclusions-form";
import { inclusionsFromDraft, inclusionsSaved, toInclusionsInput, type InclusionsValues } from "../inclusions.schema";
import type { SubmitIntent } from "../use-draft-form";
import type { DraftStepProps } from "./step-props";

/**
 * Inclusions & requirements, the last step: PATCHes /inclusions only when something changed. Save and
 * Publish then makes the package public (no departures needed); Save Draft (top bar) saves and stays. If
 * publishing fails, the step is already saved, so trying again only publishes. On a package published
 * before (PackageEditor), it only saves.
 */
export default function InclusionsStep({ formId, draftId, onNext, onBack }: DraftStepProps) {
    const draft = usePackageDraft(draftId);
    const save = useUpdatePackageInclusions(draftId);
    const publish = usePublishPackage(draftId);
    const pending = save.isPending || publish.isPending;
    const isDraft = draft.data?.status === "DRAFT";
    const saved = inclusionsFromDraft(draft.data);

    const submit = async (values: InclusionsValues, intent: SubmitIntent) => {
        const input = toInclusionsInput(values);
        save.reset();
        publish.reset();
        if (intent === "draft") {
            return save.mutate(input, { onSuccess: () => toast.success("Draft saved"), onError: (error) => toast.error(error.message) });
        }
        try {
            if (!inclusionsSaved(draft.data) || !sameJson(input, toInclusionsInput(saved))) await save.mutateAsync(input);
            if (isDraft) await publish.mutateAsync();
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
                    submitLabel={isDraft ? "Save and Publish" : "Save changes"}
                />
            </div>
        </div>
    );
}
