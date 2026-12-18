import { cn } from "@repo/ui/lib/utils";
import { Skeleton } from "./skeleton";

/**
 * Trek and package cards share one shape: image, facts line, title, a second line, then the price at the
 * bottom right. They differ in the image ratio, the spacing, and the trek leader beside a package's price.
 * The second line stands for a trek's location, a package's trek name, or a package title on two lines.
 */
const VARIANTS = {
  trek: { image: "aspect-4/3", title: "w-3/5", footer: "mt-2", guide: false },
  package: { image: "aspect-5/4", title: "w-4/5", footer: "mt-5", guide: true },
} as const;

export type CardSkeletonVariant = keyof typeof VARIANTS;

interface CardSkeletonProps {
  /** trek: TrekCard. package: PackageCard. */
  variant: CardSkeletonVariant;
  /** Width, as on the real card: full width by default, a fixed width in carousels. */
  className?: string;
}

/** Loading stand-in with the same footprint as TrekCard or PackageCard. */
export function CardSkeleton({ variant, className }: CardSkeletonProps) {
  const { image, title, footer, guide } = VARIANTS[variant];

  return (
    <div className={cn("flex flex-col pb-2", className ?? "w-full")}>
      <Skeleton className={cn("w-full rounded-xl mb-4", image)} />
      <Skeleton className="h-4 w-2/5 mb-2" />
      <Skeleton className={cn("h-6 mb-1", title)} />
      <Skeleton className="h-4 w-1/3 my-1" />
      <div className={cn("flex items-end justify-between gap-3", footer)}>
        {guide && (
          <div className="flex items-center gap-2">
            <Skeleton className="size-6 rounded-full" />
            <Skeleton className="h-4 w-20" />
          </div>
        )}
        <div className="ml-auto flex flex-col items-end gap-1.5">
          <Skeleton className="h-3 w-16" />
          <Skeleton className="h-5 w-24" />
        </div>
      </div>
    </div>
  );
}

/** `count` card skeletons, for a grid or a carousel's fallback. */
export function CardSkeletons({ count, ...props }: CardSkeletonProps & { count: number }) {
  return Array.from({ length: count }, (_, index) => <CardSkeleton key={index} {...props} />);
}
