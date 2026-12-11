"use client"
import { cn } from "@repo/ui/lib/utils";
import { Circle, Info, Loader2, LockKeyhole, MapPin, Mountain, Search } from "lucide-react";
import { LoadMoreRow } from "@/components/shared/remote-list";
import type { TrekItems } from "./trek-select-step";

type SidebarProps = {
    treks: TrekItems[];
    /** Active / inactive totals for the current search; undefined while loading. */
    counts?: { active: number; inactive: number };
    search: string;
    onSearchChange: (search: string) => void;
    loading: boolean;
    error: string | null;
    hasMore: boolean;
    onLoadMore: () => void;
    loadingMore: boolean;
    onSelectTrek: (trek: TrekItems) => void;
    selectedTrekId: string | null;
}

export default function TrekSelectStepSidebar({
    treks,
    counts,
    search,
    onSearchChange,
    loading,
    error,
    hasMore,
    onLoadMore,
    loadingMore,
    onSelectTrek,
    selectedTrekId,
}: SidebarProps) {
    return (
        <div className="w-92.5 border-r border-slate-200 bg-slate-50/50 flex flex-col h-[calc(100dvh-68px)] sticky top-17">
            {/* header */}
            <div className="w-full px-3 py-4 border-b border-border flex justify-between items-center">
                <h3 className="font-bold text-base ">Select a Trek</h3>
                <div className="rounded-full p-1 bg-white border-border border flex items-center">
                    <span className="text-xs font-medium px-3 py-1.5 rounded-full text-white bg-magic-green">{counts?.active ?? "–"} Active</span>
                    {/* Inactive treks can't take new packages, so they aren't listed. */}
                    <span
                        title="Inactive treks are paused by Scoutripper and can't take new packages."
                        className="text-xs font-medium px-3 py-1.5 rounded-full text-foreground/60 flex items-center gap-2"
                    >
                        {counts?.inactive ?? "–"} Inactive <Info className="size-3.5 text-foreground" />
                    </span>
                </div>
            </div>

            <div className="w-full pt-4 flex-1 flex flex-col overflow-hidden">
                <div className="px-4 mb-3 shrink-0">
                    <div className="w-full h-11 rounded-full border border-border bg-white flex items-center gap-2 px-4 focus-within:border-primary transition-border duration-200">
                        <Search className="size-4 text-foreground/50" />
                        <input
                            type="search"
                            value={search}
                            onChange={(e) => onSearchChange(e.target.value)}
                            placeholder="Search for treks"
                            aria-label="Search for treks"
                            className="w-full h-full bg-transparent outline-none text-sm placeholder:text-foreground/60 text-foreground" />
                    </div>
                </div>

                <ul className="overflow-y-auto px-4 space-y-3 flex-1 pb-4 pt-1 m-0 list-none">
                    {loading ? (
                        <li className="flex h-40 items-center justify-center gap-2 text-sm text-foreground/60" role="status">
                            <Loader2 className="size-4 animate-spin" /> Loading treks…
                        </li>
                    ) : error ? (
                        <li role="alert" className="px-2 py-6 text-center text-sm text-danger-red">{error}</li>
                    ) : treks.length === 0 ? (
                        <li className="px-2 py-6 text-center text-sm text-foreground/60">
                            {search.trim() ? `No active treks match "${search.trim()}".` : "No active treks yet."}
                        </li>
                    ) : (
                        treks.map((trek) => (
                            <TrekItemCard
                                key={trek.id}
                                trek={trek}
                                isSelected={trek.id === selectedTrekId}
                                onSelect={() => onSelectTrek(trek)} />
                        ))
                    )}
                    <LoadMoreRow remote={{ onSearchChange, hasMore, onLoadMore, loadingMore }} optionCount={treks.length} />
                </ul>
            </div>
        </div>
    )
}

type TrekItemCardProps = {
    trek: TrekItems;
    isSelected: boolean;
    onSelect: () => void;
}
const TrekItemCard = ({ trek, isSelected, onSelect }: TrekItemCardProps) => {
    const { title, bannerImage, distanceKm, durationDays, maxAltitudeFt, region, isLocked } = trek;
    // Only the facts the trek has: "15km • 4days • 14100ft".
    const facts = [distanceKm !== null && `${distanceKm}km`, `${durationDays}days`, maxAltitudeFt !== null && `${maxAltitudeFt}ft`].filter(Boolean) as string[];
    return (
        <li
            role="button"
            tabIndex={0}
            onClick={onSelect}
            onKeyDown={(e) => {
                if ((e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    onSelect();
                }
                if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    const next = e.currentTarget.nextElementSibling as HTMLElement;
                    if (next) next.focus();
                }
                if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    const prev = e.currentTarget.previousElementSibling as HTMLElement;
                    if (prev) prev.focus();
                }
            }}
            className={cn(
                "w-full text-left border transition-all duration-200 border-border rounded-md overflow-hidden outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary list-none",
                "cursor-pointer hover:border-primary hover:ring-2 hover:ring-primary",
                isSelected && "border-primary ring-1 ring-primary"
            )}
        >
            <div className={cn(
                "h-27.5 p-2 flex items-center gap-2.5 rounded-md w-full shrink-0 bg-white",
                isLocked && "opacity-60"
            )}>
                {bannerImage ? (
                    // eslint-disable-next-line @next/next/no-img-element -- trek cover from our storage
                    <img className="h-full w-26 shrink-0 rounded-md object-cover" src={bannerImage} alt={title} />
                ) : (
                    <div className="flex h-full w-26 shrink-0 items-center justify-center rounded-md bg-surface text-foreground/30"><Mountain className="size-6" /></div>
                )}

                <div className="flex-1 h-full flex flex-col justify-between min-w-0">
                    <div className="w-full my-auto space-y-px">
                        <div className="flex items-center gap-1.5 text-xs text-foreground/60">
                            {facts.map((fact, i) => (
                                <span key={fact} className="flex items-center gap-1.5">
                                    {i > 0 && <Circle className="size-1 fill-current text-foreground/60" />}
                                    {fact}
                                </span>
                            ))}
                        </div>
                        <h4 className="text-sm font-semibold truncate">{title}</h4>
                        <p className="text-xs text-primary flex items-center gap-1 min-w-0">
                            <MapPin className="size-3.5 text-primary shrink-0" />
                            <span className="truncate">{region}</span>
                        </p>
                    </div>

                    {isLocked && <span className="text-micro mt-auto font-medium flex items-center gap-1 uppercase white rounded-full py-[1.5px] px-2 bg-black w-fit text-white">
                        <LockKeyhole className="size-3 shrink-0" />
                        <span className="pt-px">
                            Locked
                        </span>
                    </span>}
                </div>
            </div>
        </li>
    )
}