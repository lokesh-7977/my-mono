import { Button } from "@repo/ui/components/button";
import { ArrowRight } from "lucide-react";
import type { ReactNode } from "react";

interface FormFooterProps {
    /** Submit this <form> (a react-hook-form step) instead of calling onContinue. */
    formId?: string;
    onContinue?: () => void;
    /** Hidden on the first step. */
    onBack?: () => void;
    /** Saving: disables the button and changes its label. */
    pending?: boolean;
    /** Save failure, shown above the buttons. */
    error?: string | null;
    /** Success message, shown above the buttons. */
    notice?: string | null;
    /** Optional second button, left of Save and Continue (e.g. Save as Draft). Without it the footer is unchanged. */
    secondaryAction?: ReactNode;
    /** Label of the primary button; defaults to "Save and Continue". */
    submitLabel?: string;
}

export default function FormFooter({ formId, onContinue, onBack, pending, error, notice, secondaryAction, submitLabel = "Save and Continue" }: FormFooterProps) {
    const primary = (
        <Button
            {...(formId ? { type: "submit" as const, form: formId } : { type: "button" as const, onClick: onContinue })}
            disabled={pending}
            className="h-11 px-4 cursor-pointer group transition-all duration-200"
        >
            {pending ? "Saving…" : submitLabel}
            <ArrowRight className="size-4 stroke-3 group-hover:translate-x-1 transition-all duration-150 ease-out" />
        </Button>
    );
    return (
        <div className="pt-15">
            {error && <p role="alert" className="text-danger-red text-sm pb-3">{error}</p>}
            {!error && notice && <p role="status" className="text-magic-green text-sm font-medium pb-3">{notice}</p>}
            <div className="border-t border-border w-full pt-4 flex items-center justify-between">
                {onBack ? (
                    <Button type="button" variant={"ghost"} onClick={onBack} className="h-11 px-4 cursor-pointer">Back</Button>
                ) : <span />}
                {secondaryAction ? (
                    <div className="flex items-center gap-3">
                        {secondaryAction}
                        {primary}
                    </div>
                ) : primary}
            </div>
        </div>
    )
}
