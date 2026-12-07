import { cn } from "@repo/ui/lib/utils";
import { ReviewCard } from "./review-card";
import { ReviewSummary } from "./review-summary";
import type { ReviewItem, ReviewSummaryData } from "./types";
import { OutlineLink } from "@/components/shared/outline-link";

interface ReviewsSectionProps {
    title: string;
    summary: ReviewSummaryData;
    reviews: ReviewItem[];
    viewAllHref?: string;
    calculationHref?: string;
    className?: string;
}

/** Reviews block shared by host, trek and package pages: summary sidebar + review list. */
export function ReviewsSection({ title, summary, reviews, viewAllHref, calculationHref, className }: ReviewsSectionProps) {
    if (!reviews.length) return null;

    return (
        <section className={cn("w-full px-4 sm:px-6 lg:px-8 my-16", className)}>
            <h2 className="text-2xl font-bold text-foreground mb-12">{title}</h2>

            <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-10 lg:gap-16">
                <ReviewSummary summary={summary} calculationHref={calculationHref} />

                <div>
                    <div className="divide-y divide-zinc-200">
                        {reviews.map((review) => (
                            <ReviewCard key={review.id} review={review} />
                        ))}
                    </div>

                    {viewAllHref && (
                        <OutlineLink href={viewAllHref} className="mt-6">
                            View all testimonials
                        </OutlineLink>
                    )}
                </div>
            </div>
        </section>
    );
}
