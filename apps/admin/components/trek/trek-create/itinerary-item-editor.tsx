"use client";

import { CloudUpload, Eye, Flag, Image as ImageIcon, Loader2, MapPin, Mountain, Ruler, Timer, Trash2, TrashIcon } from "lucide-react";
import { cn } from "@repo/ui/lib/utils";
import { useUpload } from "@/api/upload/upload.services";
import { DESCRIPTION_MAX, isDescriptionTooLong, itemLabel, missingInItem, type ItineraryItem, type TrekType } from "./itinerary.schema";

interface ItineraryItemEditorProps {
    item: ItineraryItem | undefined;
    itemIndex: number;
    trekType: TrekType;
    /** After a Save attempt: mark what this day still needs. */
    showMissing: boolean;
    /** This stop is set earlier than the one before it. */
    timeOutOfOrder: boolean;
    onUpdate: (id: string, updates: Partial<ItineraryItem>) => void;
    onRemove: (id: string) => void;
}

/** Numbers as typed: digits and one dot, up to a limit. */
const STATS = [
    { key: "distanceKm", label: "Distance", icon: Ruler, unit: "km", max: 50, missing: "distance" },
    { key: "durationHours", label: "Duration", icon: Timer, unit: "hrs", max: 24, missing: null },
    { key: "altitudeFt", label: "Max Altitude", icon: Mountain, unit: "ft", max: 30000, missing: "altitude" },
] as const;

const PLACES = [
    { key: "startLocation", label: "Start", icon: MapPin, placeholder: "e.g. Sankri" },
    { key: "endLocation", label: "End", icon: Flag, placeholder: "e.g. Juda Ka Talab" },
] as const;

export default function ItineraryItemEditor({ item, itemIndex, trekType, showMissing, timeOutOfOrder, onUpdate, onRemove }: ItineraryItemEditorProps) {
    const photo = useUpload("ITINERARY_IMAGE");

    if (!item) {
        return (
            <div className="flex h-full flex-col items-center justify-center pt-32 text-slate-400">
                <Mountain className="mb-4 size-12 opacity-20" />
                <p className="font-medium">Add {trekType === "multi" ? "a day" : "a stop"} to start.</p>
            </div>
        );
    }

    const missing = showMissing ? missingInItem(item, trekType) : [];
    const label = itemLabel(trekType, itemIndex);
    const tooLong = isDescriptionTooLong(item);
    const descriptionInvalid = missing.includes("description") || tooLong;
    const timeInvalid = missing.includes("time") || timeOutOfOrder;

    const pickPhoto = async (file: File) => {
        try {
            const { url } = await photo.upload(file);
            onUpdate(item.id, { image: { url, name: file.name, size: file.size } });
        } catch {
            // Shown from photo.error.
        }
    };

    return (
        <div className="mx-auto max-w-6xl px-5">
            <div className="mb-3 flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase text-slate-400">Editing {label}</h2>
                <button
                    type="button"
                    aria-label={`Remove ${label}`}
                    onClick={() => onRemove(item.id)}
                    className="rounded-lg border border-slate-200 bg-white p-2 text-slate-400 transition-colors hover:text-red-500"
                >
                    <Trash2 className="size-4" />
                </button>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
                <div className="mb-6">
                    {trekType === "multi" ? (
                        <span className="mb-3 block text-sm font-bold text-foreground">{label}</span>
                    ) : (
                        <div className="mb-3 flex items-center gap-3">
                            <span className="text-sm font-bold text-foreground">{label}</span>
                            <input
                                type="time"
                                value={item.time}
                                onChange={(e) => onUpdate(item.id, { time: e.target.value })}
                                aria-label={`${label} time`}
                                aria-invalid={timeInvalid}
                                className={cn("border-b-2 bg-transparent text-sm font-bold text-foreground outline-none focus:border-primary", timeInvalid ? "border-danger-red" : "border-slate-100")}
                            />
                        </div>
                    )}
                    <input
                        type="text"
                        value={item.title}
                        onChange={(e) => onUpdate(item.id, { title: e.target.value })}
                        placeholder={trekType === "multi" ? "Enter day title" : "Enter stop title"}
                        aria-label={`${label} title`}
                        aria-invalid={missing.includes("title")}
                        className={cn(
                            "w-full border-b-2 bg-transparent pb-1 text-2xl font-bold text-foreground outline-none transition-colors placeholder:text-foreground/40 focus:border-primary",
                            missing.includes("title") ? "border-danger-red" : "border-slate-100",
                        )}
                    />
                </div>

                <div data-field-error={missing.includes("photo") ? true : undefined} className={cn("mb-8 flex items-center justify-between rounded-lg border px-4 py-3", missing.includes("photo") && "border-danger-red")}>
                    <div className="flex items-center gap-2 text-sm font-bold text-foreground">
                        <ImageIcon className="size-5 text-primary" />
                        {trekType === "multi" ? "Day" : "Stop"} Photo
                        {photo.error && <span className="font-medium text-danger-red">{photo.error}</span>}
                    </div>
                    {!item.image ? (
                        <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-7 py-2 text-sm font-bold text-slate-400 transition-colors duration-150 hover:bg-slate-100">
                            <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                disabled={photo.isUploading}
                                onChange={(e) => {
                                    const file = e.target.files?.[0];
                                    e.target.value = "";
                                    if (file) void pickPhoto(file);
                                }}
                            />
                            {photo.isUploading ? <Loader2 className="h-9 w-4 animate-spin" /> : <CloudUpload className="h-9 w-4 text-slate-400" />}
                            {photo.isUploading ? `Uploading… ${photo.progress}%` : "Add Photo"}
                        </label>
                    ) : (
                        <div className="flex min-w-80 gap-2.5 rounded-lg border border-slate-200 bg-white p-2 shadow-md shadow-foreground/5">
                            {/* eslint-disable-next-line @next/next/no-img-element -- uploaded to our storage */}
                            <img src={item.image.url} alt={`${label} photo`} className="size-9 rounded-md object-cover" />
                            <div title={item.image.name} className="flex w-full items-center justify-between gap-4">
                                <div className="flex flex-col overflow-hidden text-sm font-semibold">
                                    <span className="max-w-40 truncate text-foreground">{item.image.name}</span>
                                    {item.image.size > 0 && (
                                        <span className="text-micro font-medium text-slate-400">{(item.image.size / (1024 * 1024)).toFixed(2)} MB</span>
                                    )}
                                </div>
                                <div className="flex items-center gap-0.5">
                                    <a href={item.image.url} target="_blank" rel="noreferrer" aria-label="View photo" className="rounded-md p-2 transition-all duration-150 hover:bg-foreground/5">
                                        <Eye className="size-4 text-slate-400" />
                                    </a>
                                    <button
                                        type="button"
                                        aria-label="Remove photo"
                                        onClick={() => onUpdate(item.id, { image: null })}
                                        className="cursor-pointer rounded-md p-2 transition-all duration-150 hover:bg-red-50"
                                    >
                                        <TrashIcon className="size-4 text-red-500" />
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                <div className="mb-6 grid grid-cols-1 gap-6 md:grid-cols-3">
                    {STATS.map((stat) => {
                        const Icon = stat.icon;
                        const isMissing = stat.missing !== null && missing.includes(stat.missing);
                        return (
                            <div key={stat.key}>
                                <label className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                                    <Icon className="size-4" /> {stat.label}
                                    {stat.missing && <span className="text-danger-red">*</span>}
                                </label>
                                <div className="relative">
                                    <input
                                        type="text"
                                        inputMode="decimal"
                                        value={item[stat.key]}
                                        onChange={(e) => {
                                            const value = e.target.value;
                                            if (value === "" || (/^\d*\.?\d*$/.test(value) && Number(value) <= stat.max)) onUpdate(item.id, { [stat.key]: value });
                                        }}
                                        aria-label={stat.label}
                                        aria-invalid={isMissing}
                                        className={cn(
                                            "h-11.5 w-full rounded-xl border bg-surface focus:bg-white px-4 text-base font-bold text-foreground outline-none transition-all focus:border-primary focus:ring-2 focus:ring-primary/20",
                                            isMissing ? "border-danger-red" : "border-slate-200",
                                        )}
                                    />
                                    <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-medium text-slate-400">{stat.unit}</span>
                                </div>
                            </div>
                        );
                    })}
                </div>

                <div className="mb-10 grid grid-cols-1 gap-6 md:grid-cols-2">
                    {PLACES.map((place) => {
                        const Icon = place.icon;
                        return (
                            <div key={place.key}>
                                <label className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                                    <Icon className="size-4" /> {place.label}
                                    <span className="font-medium normal-case tracking-normal text-slate-400">(optional)</span>
                                </label>
                                <input
                                    type="text"
                                    value={item[place.key]}
                                    onChange={(e) => onUpdate(item.id, { [place.key]: e.target.value })}
                                    placeholder={place.placeholder}
                                    maxLength={100}
                                    aria-label={`${place.label} location`}
                                    className="h-11.5 w-full rounded-xl border border-slate-200 bg-surface focus:bg-white px-4 text-base text-foreground outline-none transition-all focus:border-primary focus:ring-2 focus:ring-primary/20"
                                />
                            </div>
                        );
                    })}
                </div>

                <div>
                    <div className="mb-3 flex items-center justify-between">
                        <label htmlFor={`description-${item.id}`} className="block text-sm font-bold text-foreground">
                            Detailed Description <span className="text-danger-red">*</span>
                        </label>
                        <span className={cn("text-xs font-medium", tooLong ? "text-red-500" : "text-slate-400")}>
                            {item.description.length} / {DESCRIPTION_MAX} characters
                        </span>
                    </div>
                    <textarea
                        id={`description-${item.id}`}
                        aria-invalid={descriptionInvalid}
                        rows={5}
                        maxLength={DESCRIPTION_MAX}
                        value={item.description}
                        onChange={(e) => onUpdate(item.id, { description: e.target.value })}
                        className={cn(
                            "w-full resize-none rounded-2xl border bg-surface focus:bg-white px-5 py-3 text-base leading-relaxed text-slate-600 outline-none transition-all focus:border-primary focus:ring-2 focus:ring-primary/20",
                            descriptionInvalid ? "border-danger-red" : "border-slate-200",
                        )}
                    />
                </div>
            </div>
        </div>
    );
}
