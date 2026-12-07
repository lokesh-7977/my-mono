import { cn } from "@repo/ui/lib/utils";
import { Skeleton } from "./skeleton";

/** Loading stand-in with the same footprint as TrekCard. */
export function TrekCardSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn("flex flex-col pb-2", className ?? "w-full")}>
      <Skeleton className="w-full aspect-4/3 rounded-xl mb-4" />
      <Skeleton className="h-4 w-2/5 mb-2" />
      <Skeleton className="h-6 w-3/5 mb-2" />
      <Skeleton className="h-4 w-1/3 mb-3" />
      <Skeleton className="h-4 w-1/4 ml-auto mb-1.5" />
      <Skeleton className="h-5 w-2/5 ml-auto" />
    </div>
  );
}
