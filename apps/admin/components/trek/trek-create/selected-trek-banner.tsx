"use client";

import type { TrekItems } from "./trek-select-step";

interface SelectedTrekBannerProps {
    trek: TrekItems;
    /** Back to Select Trek. Without it the trek can't be changed (a published package). */
    onChange?: () => void;
}

/** One quiet line at the end of the tab row: the master trek this package is built on, and a way back to pick another. */
export function SelectedTrekBanner({ trek, onChange }: SelectedTrekBannerProps) {
    return (
        <p className="flex items-center justify-end gap-1 whitespace-nowrap text-sm text-foreground/60">
            <span className="shrink-0">Package on</span>
            {/* A long name is cut short, so Change trek stays in view. */}
            <span title={trek.title} className="truncate font-semibold text-foreground">{trek.title}</span>
            {onChange && (
                <>
                    <span aria-hidden>·</span>
                    <button type="button" onClick={onChange} className="shrink-0 cursor-pointer font-medium text-primary hover:underline">
                        Change trek
                    </button>
                </>
            )}
        </p>
    );
}
