/** Aggregate shown in the reviews sidebar. */
export interface ReviewSummaryData {
    /** Overall average, 0-5. */
    score: number;
    totalReviews: number;
    /** Category averages (guide expertise, safety, logistics, sustainability). */
    categories: { label: string; score: number }[];
    /** Scale of the category scores; the bars fill to score / max. */
    categoryMax?: number;
}

export interface ReviewItem {
    id: string;
    author: { name: string; avatarUrl: string | null };
    trekName?: string;
    guideName?: string;
    /** 1-5 */
    rating: number;
    /** ISO date */
    postedAt: string;
    title?: string;
    comment: string;
    photos: string[];
}
