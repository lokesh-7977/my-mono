import type { BaseSyntheticEvent } from "react";
import type { FieldErrors, FieldValues } from "react-hook-form";
import { toast } from "sonner";

/** One id for every validation toast, so pressing the button again updates it instead of stacking. */
const TOAST_ID = "form-validation";
const MAX_LISTED = 3;

/** Every message in the errors, including those inside lists (e.g. documents.0.name). */
function collectMessages(node: unknown): string[] {
    if (!node || typeof node !== "object") return [];
    if ("message" in node && typeof node.message === "string" && node.message) return [node.message];
    // "ref" holds the DOM element, not an error.
    return Object.entries(node).flatMap(([key, value]) => (key === "ref" ? [] : collectMessages(value)));
}

/** Show one validation message; screen readers announce it. */
export const toastValidation = (message: string, description?: string) =>
    toast.error(message, { id: TOAST_ID, description, descriptionClassName: "whitespace-pre-line" });

/**
 * Bring the first field with a problem into view. Fields mark themselves with data-field-error (on the
 * message) or aria-invalid (on the control); the first one on the page wins.
 */
export function scrollToFirstError(root: HTMLElement | null) {
    // The messages render just after validation, so wait for them.
    setTimeout(() => {
        const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        root?.querySelector('[data-field-error], [aria-invalid="true"]')?.scrollIntoView({ block: "center", behavior: reduceMotion ? "auto" : "smooth" });
    }, 100);
}

/**
 * The second argument of react-hook-form's handleSubmit: says what is missing in a toast and scrolls to
 * the first problem. It adds to the message under each field, it doesn't replace it.
 */
export function toastFormErrors<TValues extends FieldValues>(errors: FieldErrors<TValues>, event?: BaseSyntheticEvent) {
    scrollToFirstError(event?.target instanceof HTMLFormElement ? event.target : null);
    const messages = [...new Set(collectMessages(errors))];
    if (messages.length === 0) return;
    if (messages.length === 1) return void toastValidation(messages[0]!);
    const rest = messages.length - MAX_LISTED;
    const listed = messages.slice(0, MAX_LISTED);
    toastValidation("Please fix these before continuing", [...listed, ...(rest > 0 ? [`and ${rest} more`] : [])].join("\n"));
}
