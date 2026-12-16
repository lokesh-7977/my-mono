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
        <p className="whitespace-nowrap text-sm text-foreground/60">
            Package on <span className="font-semibold text-foreground">{trek.title}</span>
            {onChange && (
                <>
                    <span aria-hidden> · </span>
                    <button type="button" onClick={onChange} className="cursor-pointer font-medium text-primary hover:underline">
                        Change trek
                    </button>
                </>
            )}
        </p>
    );
}
