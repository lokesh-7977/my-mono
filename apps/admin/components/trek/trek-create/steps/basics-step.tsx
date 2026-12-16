"use client";

import { toast } from "sonner";
import { usePackageDraft, useUpdatePackageBasics } from "@/api/package/package.services";
import FormFooter from "@/components/shared/form-footer";
import { sameJson } from "@/lib/same-json";
import { useUser } from "@/lib/auth/auth-context";
import BasicsForm from "../basics-form";
import { basicsFromDraft, toBasicsInput, type BasicsValues } from "../basics.schema";
import type { SubmitIntent } from "../use-draft-form";
import type { DraftStepProps } from "./step-props";

/** Basics: starts from the draft (or the trek), PATCHes /basics only when something changed. */
export default function BasicsStep({ formId, draftId, trek, onNext, onBack }: DraftStepProps) {
    const draft = usePackageDraft(draftId);
    const save = useUpdatePackageBasics(draftId);
    // The package is the vendor's own for now; with team accounts this becomes the active account's name.
    const accountName = useUser().name;
    const saved = basicsFromDraft(draft.data, trek, accountName);
    // The draft starts with the trek's copied fields but no photos: until the gallery is saved, Basics hasn't been.
    const basicsSent = (draft.data?.galleryImages?.length ?? 0) > 0;

    const submit = async (values: BasicsValues, intent: SubmitIntent) => {
        const input = toBasicsInput(values);
        if (intent === "draft") {
            return save.mutate(input, { onSuccess: () => toast.success("Draft saved"), onError: (error) => toast.error(error.message) });
        }
        if (basicsSent && sameJson(input, toBasicsInput(saved))) return onNext();
        await save.mutateAsync(input).then(onNext, () => undefined); // error shown from save.error
    };

    return (
        <div className="w-full pb-24">
            <div className="mb-8">
                <h1 className="mb-2 font-bricolage-grotesque text-3xl font-bold text-foreground">Trek Basics</h1>
                <p className="text-muted-foreground">Start by adding the fundamental details of your trek listing.</p>
            </div>
            <div className="rounded-2xl border border-border/60 bg-white p-8 shadow-sm">
            <BasicsForm
                formId={formId}
                defaultValues={saved}
                onSubmit={submit}
                difficulty={trek.difficulty}
                locationLabel={draft.data?.location?.name ?? trek.region}
                trekLocationId={trek.regionId}
            />
            <FormFooter formId={formId} onBack={onBack} pending={save.isPending} error={save.error?.message} submitLabel={draft.data?.status === "DRAFT" ? undefined : "Save changes"} />
            </div>
        </div>
    );
}
