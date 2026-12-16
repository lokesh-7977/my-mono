import { useRef, type FormEvent } from "react";
import { useForm, type DefaultValues, type FieldValues, type Resolver } from "react-hook-form";
import { toastFormErrors } from "@/lib/toast-form-errors";

/** "draft": save what is there and stay. "continue": the step must be complete. */
export type SubmitIntent = "draft" | "continue";

/** Submit a step's form as a draft, from outside it (the top bar). Not a submit button, so Enter in a field never saves a draft. */
export function submitAsDraft(formId: string) {
    const form = document.getElementById(formId);
    if (!(form instanceof HTMLFormElement)) return;
    form.dataset.intent = "draft";
    form.requestSubmit();
}

/** Whether the step's form has edits that aren't saved. */
export const hasUnsavedChanges = (formId: string) => document.getElementById(formId)?.dataset.dirty === "true";

interface DraftFormOptions<TValues extends FieldValues> {
    /** Rules to continue. */
    resolver: Resolver<TValues>;
    /** Rules for a draft: required fields may be empty, but what is typed must be valid. */
    draftResolver: Resolver<TValues>;
    defaultValues: DefaultValues<TValues>;
    /** Called with values valid for the intent. */
    onSubmit: (values: TValues, intent: SubmitIntent) => void;
}

/** useForm for a wizard step that can also be saved unfinished. Put `formProps` on the <form>. */
export function useDraftForm<TValues extends FieldValues>({ resolver, draftResolver, defaultValues, onSubmit }: DraftFormOptions<TValues>) {
    /** The intent being submitted, so the resolver knows which rules apply. */
    const intentRef = useRef<SubmitIntent>("continue");
    const form = useForm<TValues>({
        resolver: (values, context, options) => (intentRef.current === "draft" ? draftResolver : resolver)(values, context, options),
        defaultValues,
        mode: "onTouched",
    });
    const submit = (event: FormEvent<HTMLFormElement>) => {
        const intent = event.currentTarget.dataset.intent === "draft" ? "draft" : "continue";
        delete event.currentTarget.dataset.intent;
        intentRef.current = intent;
        void form.handleSubmit((values) => onSubmit(values, intent), toastFormErrors)(event);
    };
    return { ...form, formProps: { onSubmit: submit, "data-dirty": form.formState.isDirty } };
}
