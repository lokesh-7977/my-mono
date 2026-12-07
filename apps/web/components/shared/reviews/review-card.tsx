import Image from "next/image";
import { ThumbsDown, ThumbsUp } from "lucide-react";
import { StarRating } from "./star-rating";
import { ReviewPhotos } from "./review-photos";
import { timeAgo } from "./review-format";
import type { ReviewItem } from "./types";

/** One review: author, trek and guide, stars and date, title, quote, photos, feedback. */
export function ReviewCard({ review }: { review: ReviewItem }) {
    const context = [review.trekName, review.guideName].filter(Boolean);

    return (
        <article className="flex flex-col gap-3 py-6 first:pt-0">
            <header className="flex items-center gap-3">
                <div className="relative size-10 shrink-0 overflow-hidden rounded-full bg-zinc-200">
                    {review.author.avatarUrl ? (
                        <Image src={review.author.avatarUrl} alt={review.author.name} fill sizes="40px" className="object-cover" />
                    ) : (
                        <span className="flex size-full items-center justify-center text-sm font-bold text-zinc-500">
                            {review.author.name.charAt(0).toUpperCase()}
                        </span>
                    )}
                </div>
                <div className="min-w-0">
                    <p className="text-sm font-bold text-foreground">{review.author.name}</p>
                    {context.length > 0 && (
                        <p className="flex items-center gap-1.5 text-xs text-foreground/50">
                            {review.trekName && <span>{review.trekName}</span>}
                            {review.trekName && review.guideName && <span className="size-0.5 rounded-full bg-zinc-300" />}
                            {review.guideName && <span className="font-medium text-primary">{review.guideName}</span>}
                        </p>
                    )}
                </div>
            </header>

            <div className="flex items-center gap-2 text-xs text-foreground/50">
                <StarRating rating={review.rating} />
                <span className="size-0.5 rounded-full bg-zinc-300" />
                <time dateTime={review.postedAt}>{timeAgo(review.postedAt)}</time>
            </div>

            {review.title && <h3 className="text-lg font-bold text-primary-700">{review.title}</h3>}
            <p className="text-base italic leading-relaxed text-foreground font-lato">&ldquo;{review.comment}&rdquo;</p>

            <ReviewPhotos photos={review.photos} title={review.title ?? `${review.author.name}'s photos`} />

            <div className="flex items-center gap-4 text-xs text-foreground/50">
                <button type="button" className="flex items-center gap-1 hover:text-primary cursor-pointer">
                    <ThumbsUp className="size-3.5" />
                    Helpful
                </button>
                <button type="button" className="flex items-center gap-1 hover:text-primary cursor-pointer">
                    <ThumbsDown className="size-3.5" />
                    Not helpful
                </button>
            </div>
        </article>
    );
}
