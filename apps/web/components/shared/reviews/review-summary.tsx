import Link from "next/link";
import { RatingBar } from "./rating-bar";
import { ratingLabel } from "./review-format";
import type { ReviewSummaryData } from "./types";

/** Score tile, label, review count and per-category bars. */
export function ReviewSummary({ summary, calculationHref }: { summary: ReviewSummaryData; calculationHref?: string }) {
    return (
        <aside className="flex flex-col gap-6">
            <div className="flex items-center gap-3">
                <span className="flex size-14 items-center justify-center rounded-xl bg-primary text-2xl font-bold text-white">
                    {summary.score.toFixed(1)}
                </span>
                <div>
                    <p className="text-lg font-bold text-foreground">{ratingLabel(summary.score)}</p>
                    <p className="text-xs text-foreground/50">
                        {summary.totalReviews.toLocaleString()} verified reviews
                    </p>
                </div>
            </div>

            {summary.categories.length > 0 && (
                <div className="flex flex-col gap-5">
                    {summary.categories.map((category) => (
                        <RatingBar key={category.label} label={category.label} score={category.score} max={summary.categoryMax} />
                    ))}
                </div>
            )}

            {calculationHref && (
                <Link href={calculationHref} className="text-xs font-medium text-foreground/50 underline underline-offset-2 hover:text-primary">
                    How reviews get calculated?
                </Link>
            )}
        </aside>
    );
}
