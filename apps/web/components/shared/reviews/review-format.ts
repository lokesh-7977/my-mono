/** Word for an overall score out of 5, as shown next to the score tile. */
export function ratingLabel(score: number): string {
    if (score >= 4.8) return "Exceptional";
    if (score >= 4.5) return "Excellent";
    if (score >= 4) return "Very good";
    if (score >= 3.5) return "Good";
    return "Average";
}

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
    ["year", 365 * 24 * 3600],
    ["month", 30 * 24 * 3600],
    ["week", 7 * 24 * 3600],
    ["day", 24 * 3600],
    ["hour", 3600],
    ["minute", 60],
];

const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

/** "3 weeks ago", "yesterday", "just now". */
export function timeAgo(iso: string, now: Date = new Date()): string {
    const seconds = (new Date(iso).getTime() - now.getTime()) / 1000;
    for (const [unit, size] of UNITS) {
        if (Math.abs(seconds) >= size) return relative.format(Math.round(seconds / size), unit);
    }
    return "just now";
}
