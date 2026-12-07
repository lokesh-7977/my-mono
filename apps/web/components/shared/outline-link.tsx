import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@repo/ui/lib/utils";

/** Bordered secondary link: "Read full story", "View all testimonials", "Show all ..." */
export function OutlineLink({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
    return (
        <Link
            href={href}
            className={cn(
                "inline-flex h-10 items-center rounded-lg border border-zinc-300 px-5 text-sm font-semibold text-foreground transition-colors hover:border-primary hover:text-primary",
                className,
            )}
        >
            {children}
        </Link>
    );
}
