import type { ReviewItem, ReviewSummaryData } from "./types";

// Placeholder reviews for the host and team pages until reviews are seeded
// and public host/team review endpoints exist (reviews need bookings first).

export const SAMPLE_REVIEW_SUMMARY: ReviewSummaryData = {
    score: 4.9,
    totalReviews: 3014,
    categoryMax: 10,
    categories: [
        { label: "Guide Expertise", score: 9.8 },
        { label: "Safety Protocols", score: 9.9 },
        { label: "Logistics & Gear", score: 9.5 },
        { label: "Sustainability Impact", score: 9.7 },
    ],
};

export const SAMPLE_REVIEWS: ReviewItem[] = [
    {
        id: "sample-review-1",
        author: { name: "James Mitchell", avatarUrl: "/images/testimonial-avatar-1.png" },
        trekName: "Kashmir Great Lakes Trek",
        guideName: "Rishabh Singh",
        rating: 5,
        postedAt: "2026-11-15T09:00:00.000Z",
        title: "Excellent Trekking Experience",
        comment:
            "The logistical precision was unmatched. Scaling the pass with the team felt both safe and profoundly challenging. The guides are not just experts, but true mentors on the mountain.",
        photos: ["/images/mountain-philosophy.png", "/images/trek-memories-1.png", "/images/trek-memories-2.png"],
    },
    {
        id: "sample-review-2",
        author: { name: "Ananya Iyer", avatarUrl: "/images/testimonial-avatar-2.png" },
        trekName: "Hampta Pass Trek",
        guideName: "Priya Sharma",
        rating: 5,
        postedAt: "2026-10-28T09:00:00.000Z",
        title: "Safe, slow and unforgettable",
        comment:
            "Priya paced every climb around the slowest of us and still got the whole group over the pass. The camps were spotless and she made sure we carried every scrap of waste back down.",
        photos: ["/images/safety-manifesto.png", "/images/trek-memories-4.png"],
    },
];
