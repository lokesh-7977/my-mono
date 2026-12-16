import { Loader2 } from "lucide-react";

/** Placeholder while a step's saved data loads, so its form mounts already filled in. */
export default function StepLoading({ label }: { label: string }) {
    return (
        <div className="flex h-60 items-center justify-center gap-2 text-sm text-foreground/60" role="status">
            <Loader2 className="size-4 animate-spin" />
            {label}
        </div>
    );
}
