import { cn } from "@repo/ui/lib/utils";

/**
 * The line under every form field: always 16px tall, empty or not, so showing a
 * message never moves the layout and fields in one row keep the same height.
 *
 * Use it as the last child of the field's `space-y-2` wrapper. Field controls
 * must be display:block or flex: an inline <input>/<textarea> leaves a
 * text-line gap under it that pushes this row down.
 */
export default function FormError({ message, className }: { message?: string | null; className?: string }) {
    return (
        // -mt-2 cancels the field wrapper's space-y-2, so the message sits 4px under the control.
        <div className={cn("-mt-2 flex h-4 items-start pt-1", className)}>
            {message && <span data-field-error className="max-w-full text-xs text-danger-red">{message}</span>}
        </div>
    );
}
