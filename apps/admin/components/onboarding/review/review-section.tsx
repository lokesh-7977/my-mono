import Link from "next/link";
import type { ReactNode } from "react";
import { Pencil } from "lucide-react";
import { stepHref, type StepSlug } from "../onboarding-steps";

interface ReviewSectionProps {
    icon?: ReactNode;
    title?: string;
    /** The wizard step that edits this section; hidden once the profile is submitted. */
    editStep?: StepSlug;
    children: ReactNode;
}

/** One card of the review page, with a pencil back to the step that edits it. */
export function ReviewSection({ icon, title, editStep, children }: ReviewSectionProps) {
    return (
        <section className="relative rounded-2xl border border-border bg-white p-6">
            {editStep && (
                <Link
                    href={stepHref(editStep)}
                    aria-label={title ? `Edit ${title}` : "Edit"}
                    className="absolute right-5 top-5 text-primary transition-colors hover:text-primary/70"
                >
                    <Pencil className="size-4" />
                </Link>
            )}
            {title && (
                <h3 className="mb-4 flex items-center gap-2 text-base font-semibold">
                    <span className="text-primary">{icon}</span>
                    {title}
                </h3>
            )}
            {children}
        </section>
    );
}

/** A small label + value tile (Treks Led, Experience…). */
export function ReviewStat({ label, value }: { label: string; value: ReactNode }) {
    return (
        <div className="rounded-xl bg-surface px-4 py-3">
            <p className="text-xs font-medium text-foreground/60">{label}</p>
            <p className="mt-1 text-lg font-semibold">{value}</p>
        </div>
    );
}

export function ReviewChip({ children, tone = "muted" }: { children: ReactNode; tone?: "muted" | "primary" }) {
    return (
        <span className={tone === "primary" ? "rounded-full bg-primary/15 px-3 py-1 text-xs font-semibold text-primary" : "rounded-full bg-surface px-3 py-1 text-xs font-medium"}>
            {children}
        </span>
    );
}
