import { Star } from "lucide-react";
import { cn } from "@repo/ui/lib/utils";

/** Five stars, filled up to the rounded rating (1-5). */
export function StarRating({ rating, className }: { rating: number; className?: string }) {
    const filled = Math.round(rating);
    return (
        <span className={cn("flex items-center gap-0.5", className)} aria-label={`${rating} out of 5 stars`} role="img">
            {Array.from({ length: 5 }, (_, index) => (
                <Star
                    key={index}
                    className={cn("size-3.5", index < filled ? "fill-yellow-400 text-yellow-400" : "fill-zinc-200 text-zinc-200")}
                />
            ))}
        </span>
    );
}
