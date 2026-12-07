import { cn } from "@repo/ui/lib/utils";
import { Skeleton } from "./skeleton";

/** Loading stand-in with the same footprint as PackageCard. */
export function PackageCardSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn("flex flex-col pb-2", className ?? "w-full")}>
      <Skeleton className="w-full aspect-5/4 rounded-xl mb-4" />
      <Skeleton className="h-4 w-2/5 mb-2" />
      <Skeleton className="h-6 w-4/5 mb-4" />
      <div className="flex items-end justify-between gap-3">
        <div className="flex items-center gap-2">
          <Skeleton className="size-6 rounded-full" />
          <Skeleton className="h-4 w-20" />
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <Skeleton className="h-3 w-16" />
          <Skeleton className="h-5 w-24" />
        </div>
      </div>
    </div>
  );
}
