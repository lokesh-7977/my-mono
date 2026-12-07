import Image from "next/image";
import type { ReactNode } from "react";
import { BadgeCheck, Heart, Share2, Star } from "lucide-react";
import { Button } from "@repo/ui/components/button";
import { cn } from "@repo/ui/lib/utils";

export interface ProfileStat {
    value: string;
    label: ReactNode;
    /** "positive" renders the value in green (e.g. eco score). */
    tone?: "default" | "positive";
}

interface ProfileCardProps {
    name: string;
    avatarUrl: string | null;
    /** Line under the name: a location, an organisation type, ... */
    subtitle?: ReactNode;
    verified?: boolean;
    stats: ProfileStat[];
    ctaLabel: string;
    /** Placement (sticky, overlapping a banner, ...) is the parent's call. */
    className?: string;
}

/** The "★ Rating" stat every profile card leads with. */
export const ratingStat = (rating: number): ProfileStat => ({
    value: rating.toFixed(2),
    label: (
        <>
            <Star className="size-3 fill-yellow-400 text-yellow-400" />
            Rating
        </>
    ),
});

const ICON_BUTTON =
    "flex size-9 items-center justify-center rounded-full border border-zinc-200 text-foreground/60 transition-colors hover:border-primary hover:text-primary cursor-pointer";

/** Shared profile card for hosts and teams: avatar, name, stats, contact, share and save. */
export function ProfileCard({ name, avatarUrl, subtitle, verified, stats, ctaLabel, className }: ProfileCardProps) {
    return (
        <aside className={cn("rounded-2xl border border-zinc-200 bg-white p-6 shadow-xl shadow-black/8 flex flex-col items-center text-center", className)}>
            <div className="relative">
                <div className="relative size-28 overflow-hidden rounded-full ring-4 ring-white bg-zinc-200">
                    {avatarUrl ? (
                        <Image src={avatarUrl} alt={name} fill className="object-cover" sizes="112px" />
                    ) : (
                        <span className="flex size-full items-center justify-center text-2xl font-bold text-zinc-500">
                            {name.charAt(0).toUpperCase()}
                        </span>
                    )}
                </div>
                {verified && (
                    <span
                        title="Verified"
                        className="absolute bottom-1 right-1 flex size-7 items-center justify-center rounded-full bg-primary text-white ring-2 ring-white"
                    >
                        <BadgeCheck className="size-4" />
                    </span>
                )}
            </div>

            <h1 className="mt-4 text-title font-bold text-foreground">{name}</h1>
            {subtitle && <div className="mt-1 text-meta font-medium text-foreground/50">{subtitle}</div>}

            {stats.length > 0 && (
                <dl
                    className="mt-5 grid w-full divide-x divide-zinc-100 border-y border-zinc-100 py-4"
                    style={{ gridTemplateColumns: `repeat(${stats.length}, minmax(0, 1fr))` }}
                >
                    {stats.map((stat, index) => (
                        <div key={index} className="flex flex-col-reverse items-center gap-1">
                            <dt className="flex items-center gap-1 text-xs text-foreground/50">{stat.label}</dt>
                            <dd className={cn("text-xl font-bold", stat.tone === "positive" ? "text-emerald-600" : "text-foreground")}>
                                {stat.value}
                            </dd>
                        </div>
                    ))}
                </dl>
            )}

            <Button className="mt-5 h-11 w-full rounded-lg text-sm font-bold cursor-pointer">{ctaLabel}</Button>

            <div className="mt-4 flex items-center gap-3">
                <button type="button" aria-label={`Share ${name}`} className={ICON_BUTTON}>
                    <Share2 className="size-4" />
                </button>
                <button type="button" aria-label={`Save ${name}`} className={ICON_BUTTON}>
                    <Heart className="size-4" />
                </button>
            </div>
        </aside>
    );
}
