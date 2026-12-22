import { useId, type ReactNode } from "react";
import { cn } from "@repo/ui/lib/utils";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@repo/ui/components/select";

/** Same rule as the API, so a form never accepts a phone number the server rejects. */
export const PHONE_PATTERN = /^\+?[0-9\s-]{7,20}$/;

// --- The pieces every floating field shares (FloatingField, FloatingPhoneField) ----

/** The control inside the frame: room at the top for the floated label. It must be the label's `peer`. */
export const FLOATING_CONTROL =
    "peer block w-full bg-transparent px-3 pt-5.25 pb-2 text-base font-semibold text-foreground outline-none placeholder:text-transparent";

// Only transform properties animate (no layout work), so the label glides instead of jittering.
// The label is anchored at its floated spot (top-1.75); at rest it is pushed down to the field's middle
// (8.25px for one line, 9px for a text area) and floats by returning to 0 while shrinking 15px -> 11px.
const FLOATS =
    "peer-focus:translate-y-0 peer-focus:scale-[0.7333] " +
    "peer-[:not(:placeholder-shown)]:translate-y-0 peer-[:not(:placeholder-shown)]:scale-[0.7333] " +
    "peer-autofill:translate-y-0 peer-autofill:scale-[0.7333]";

const AT_REST = { line: cn("translate-y-[8.25px]", FLOATS), area: cn("translate-y-2.25", FLOATS), up: "scale-[0.7333]" } as const;

interface FloatingLabelProps {
    htmlFor: string;
    children: ReactNode;
    /** line, area: sits in the middle until focused or filled. up: always floated (a dropdown always has a value). */
    rest?: keyof typeof AT_REST;
    /** Adds a star, in the label's own colour. Screen readers hear "required" from the control itself. */
    required?: boolean;
}

/** The label: inside the field at rest, shrunk to the top once focused or filled. Put it after its control (FLOATING_CONTROL, placeholder=" "). */
export function FloatingLabel({ htmlFor, children, rest = "line", required }: FloatingLabelProps) {
    return (
        <label
            htmlFor={htmlFor}
            className={cn(
                "pointer-events-none absolute left-3 top-1.75 max-w-[calc(100%-2rem)] origin-top-left truncate text-body leading-normal font-medium text-foreground/50 transition-transform duration-200 ease-out",
                AT_REST[rest],
            )}
        >
            {children}
            {required && <span aria-hidden>*</span>}
        </label>
    );
}

/** The field's frame: red while it has an error, else primary on focus. */
export const fieldFrame = (error: string | undefined) =>
    cn("relative rounded-md border transition-colors", error ? "border-red-500 focus-within:border-red-500" : "border-zinc-200 focus-within:border-primary");

/** Under a field: its error, else its hint. `id` lets the control point at it (aria-describedby). */
export function FieldNote({ id, hint, error }: { id: string; hint?: ReactNode; error?: string }) {
    if (error) return <p id={id} className="mt-1 text-caption font-medium text-red-600">{error}</p>;
    return hint ? <p id={id} className="mt-1 text-caption italic text-foreground/50">{hint}</p> : null;
}

/** What a control carries for screen readers when its field has an error or a hint. */
export const describedBy = (noteId: string, { hint, error }: { hint?: ReactNode; error?: string }) => ({
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error || hint ? noteId : undefined,
});

// --- The field ----------------------------------------------------------------------

interface FloatingFieldProps {
    label: string;
    name: string;
    type?: string;
    required?: boolean;
    autoComplete?: string;
    defaultValue?: string;
    min?: string | number;
    max?: string | number;
    maxLength?: number;
    /** A text pattern the browser checks before submitting. */
    pattern?: string;
    /** The phone keyboard to show, e.g. "numeric". */
    inputMode?: "numeric" | "tel" | "email";
    /** Several lines instead of one: this many rows. */
    rows?: number;
    /** A dropdown of these choices instead of a text box (@repo/ui Select; typing a letter jumps to it). */
    options?: readonly string[];
    /** A dropdown's text until something is chosen, e.g. "Select your state". */
    placeholder?: string;
    /** A short note under the field. */
    hint?: string;
    /** Shown under the field, in place of the hint, with a red border. */
    error?: string;
    /** Shown but not editable (still submitted with the form), on a grey field. Text boxes only. */
    readOnly?: boolean;
    className?: string;
}

/** A form field whose label sits inside it until it is focused or has a value, then shrinks to the top. A dropdown always has a value, so its label stays up. */
export function FloatingField({ label, name, type = "text", required, autoComplete, defaultValue, min, max, maxLength, pattern, inputMode, rows, options, placeholder, hint, error, readOnly, className }: FloatingFieldProps) {
    const id = useId();
    const noteId = `${id}-note`;
    const a11y = describedBy(noteId, { hint, error });

    return (
        <div className={className}>
            <div className={cn(fieldFrame(error), readOnly && "bg-zinc-50 focus-within:border-zinc-200")}>
                {options ? (
                    <Select name={name} required={required} autoComplete={autoComplete} defaultValue={defaultValue}>
                        <SelectTrigger id={id} {...a11y} className={cn(FLOATING_CONTROL, "flex! h-auto! w-full cursor-pointer items-center justify-between gap-2 text-left rounded-md border-0 pr-3 text-base! focus-visible:ring-0 data-placeholder:font-medium data-placeholder:text-foreground/40 [&>svg]:size-4.5! [&>svg]:text-foreground/60")}>
                            <SelectValue placeholder={placeholder} />
                        </SelectTrigger>
                        <SelectContent position="popper" sideOffset={4} className="max-h-72 w-(--radix-select-trigger-width)">
                            {options.map((option) => <SelectItem key={option} value={option} className="cursor-pointer py-2 text-sm">{option}</SelectItem>)}
                        </SelectContent>
                    </Select>
                ) : rows ? (
                    <textarea id={id} {...a11y} name={name} rows={rows} required={required} autoComplete={autoComplete} maxLength={maxLength} defaultValue={defaultValue} placeholder=" " className={cn(FLOATING_CONTROL, "resize-none")} />
                ) : (
                    <input id={id} {...a11y} name={name} type={type} required={required} autoComplete={autoComplete} defaultValue={defaultValue} min={min} max={max} maxLength={maxLength} pattern={pattern} inputMode={inputMode} readOnly={readOnly} placeholder=" " className={cn(FLOATING_CONTROL, readOnly && "cursor-default caret-transparent text-foreground/60")} />
                )}
                <FloatingLabel htmlFor={id} rest={options ? "up" : rows ? "area" : "line"} required={required}>{label}</FloatingLabel>
            </div>
            <FieldNote id={noteId} hint={hint} error={error} />
        </div>
    );
}
