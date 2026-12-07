/** One category score: label and value above a filled bar. */
export function RatingBar({ label, score, max = 10 }: { label: string; score: number; max?: number }) {
    const percent = Math.min(100, Math.max(0, (score / max) * 100));
    return (
        <div>
            <div className="flex items-center justify-between text-xs font-semibold text-foreground">
                <span>{label}</span>
                <span>{score.toFixed(1)}</span>
            </div>
            <div
                className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-zinc-100"
                role="meter"
                aria-label={label}
                aria-valuenow={score}
                aria-valuemin={0}
                aria-valuemax={max}
            >
                <div className="h-full rounded-full bg-primary" style={{ width: `${percent}%` }} />
            </div>
        </div>
    );
}
