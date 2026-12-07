import { cn } from "@repo/ui/lib/utils";

/** Grey placeholder with a shimmer; size and shape come from className. A span (block by default) so it is valid inside text elements like <p>. */
export function Skeleton({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "block relative overflow-hidden rounded-md bg-zinc-100",
        "before:absolute before:inset-0 before:-translate-x-full before:animate-shimmer",
        "before:bg-linear-to-r before:from-transparent before:via-white/70 before:to-transparent",
        "motion-reduce:before:hidden",
        className,
      )}
    />
  );
}
