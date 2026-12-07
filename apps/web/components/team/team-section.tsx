import type { ReactNode } from "react";
import { cn } from "@repo/ui/lib/utils";

/** Heading + content block used by every section in the team page's right column. */
export function TeamSection({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
    return (
        <section className={cn("py-10 first:pt-0", className)}>
            <h2 className="mb-5 text-xl font-bold text-foreground">{title}</h2>
            {children}
        </section>
    );
}
