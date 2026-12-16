"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Trash2, UploadCloud } from "lucide-react";
import { cn } from "@repo/ui/lib/utils";
import { useUpload, validateUpload } from "@/api/upload/upload.services";
import { UPLOAD_RULES, type MediaPurpose } from "@/api/upload/upload.types";

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

interface ImageUploadGridProps {
    /** Confirmed upload URLs. */
    value?: string[];
    onChange?: (urls: string[]) => void;
    /** Upload purpose (rules and storage folder), e.g. "EXPERIENCE_PROOF". */
    purpose: MediaPurpose;
    maxFiles?: number;
    error?: string;
    headerIcon?: React.ElementType;
    className?: string;
}

/**
 * Photo picker that uploads as you add: drop or choose images, each goes
 * through /api/upload and its confirmed URL is added to the value. Plugs into
 * FormField like the other shared inputs. Images only, even when the purpose
 * also allows PDFs.
 */
export function ImageUploadGrid({ value = [], onChange, purpose, maxFiles = 3, error, headerIcon: HeaderIcon = UploadCloud, className }: ImageUploadGridProps) {
    const inputRef = useRef<HTMLInputElement>(null);
    const { upload, progress } = useUpload(purpose);
    const [dragActive, setDragActive] = useState(false);
    /** Local previews of files still uploading, shown after the uploaded ones. */
    const [pending, setPending] = useState<{ id: string; preview: string }[]>([]);
    const [uploadError, setUploadError] = useState<string | null>(null);
    // Latest value, so sequential uploads append to each other rather than to a stale list.
    const valueRef = useRef(value);
    useEffect(() => {
        valueRef.current = value;
    }, [value]);

    const accept = IMAGE_TYPES.filter((type) => UPLOAD_RULES[purpose].mimeTypes.includes(type));
    const maxMb = Math.round(UPLOAD_RULES[purpose].maxBytes / (1024 * 1024));
    const room = maxFiles - value.length - pending.length;

    const addFiles = async (files: File[]) => {
        setUploadError(null);
        if (files.length > room) {
            setUploadError(`You can add ${room} more ${room === 1 ? "photo" : "photos"}.`);
            files = files.slice(0, Math.max(room, 0));
        }
        const valid: File[] = [];
        for (const file of files) {
            const problem = accept.includes(file.type) ? validateUpload(file, purpose) : "Use a JPEG, PNG or WEBP image.";
            if (problem) setUploadError(`${file.name}: ${problem}`);
            else valid.push(file);
        }
        const queued = valid.map((file) => ({ file, id: crypto.randomUUID(), preview: URL.createObjectURL(file) }));
        setPending((prev) => [...prev, ...queued]);
        // One at a time: useUpload tracks a single upload.
        for (const item of queued) {
            try {
                const media = await upload(item.file);
                valueRef.current = [...valueRef.current, media.url];
                onChange?.(valueRef.current);
            } catch (err) {
                setUploadError(err instanceof Error ? err.message : "Upload failed. Try again.");
            } finally {
                URL.revokeObjectURL(item.preview);
                setPending((prev) => prev.filter((p) => p.id !== item.id));
            }
        }
    };

    const remove = (url: string) => onChange?.(value.filter((u) => u !== url));

    const onDrag = (event: React.DragEvent) => {
        event.preventDefault();
        setDragActive(event.type === "dragenter" || event.type === "dragover");
    };

    const message = uploadError ?? error;

    return (
        <div className={cn("w-full space-y-4", className)}>
            {room > 0 && (
                <button
                    type="button"
                    onClick={() => inputRef.current?.click()}
                    onDragEnter={onDrag}
                    onDragOver={onDrag}
                    onDragLeave={onDrag}
                    onDrop={(event) => {
                        onDrag(event);
                        void addFiles(Array.from(event.dataTransfer.files));
                    }}
                    className={cn(
                        "group flex h-55 w-full cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed outline-none transition-all duration-200 focus-visible:ring-2 focus-visible:ring-primary",
                        dragActive ? "scale-[0.99] border-primary bg-primary/5" : message ? "border-danger-red bg-surface" : "border-border-mint bg-surface hover:border-primary/50 hover:bg-primary/5",
                    )}
                >
                    <span className="mb-4 flex size-14 items-center justify-center rounded-full bg-white shadow-xs">
                        <HeaderIcon className="size-6 text-primary" />
                    </span>
                    <span className="mb-1 text-sm font-bold text-foreground">
                        {dragActive ? "Drop your photos here!" : <><span className="transition-colors group-hover:text-primary">Click to upload</span> or drag and drop</>}
                    </span>
                    <span className="text-xs font-medium text-slate-500">JPEG, PNG, WEBP (Max. {maxMb}MB)</span>
                    <span className="mt-4 rounded-full border border-border-mint bg-white px-3 py-1 text-micro font-bold uppercase tracking-wider text-slate-500">
                        Up to {room} {room === 1 ? "photo" : "photos"}
                    </span>
                </button>
            )}
            <input
                ref={inputRef}
                type="file"
                multiple={maxFiles > 1}
                accept={accept.join(",")}
                className="hidden"
                onChange={(event) => {
                    void addFiles(Array.from(event.target.files ?? []));
                    event.target.value = "";
                }}
            />

            {(value.length > 0 || pending.length > 0) && (
                <div className="flex gap-4 overflow-x-auto">
                    {value.map((url) => (
                        <div key={url} className="group relative flex size-30 shrink-0 items-center justify-center overflow-hidden rounded-lg">
                            {/* eslint-disable-next-line @next/next/no-img-element -- uploaded file, not a static asset */}
                            <img src={url} alt="" className="size-full object-cover" />
                            <button
                                type="button"
                                onClick={() => remove(url)}
                                aria-label="Remove photo"
                                className="absolute flex size-9.5 cursor-pointer rounded-xl bg-white text-red-500 opacity-0 transition-[background,color,opacity] duration-200 hover:bg-red-500 hover:text-white focus-visible:opacity-100 group-hover:opacity-100"
                            >
                                <Trash2 className="m-auto size-5" />
                            </button>
                        </div>
                    ))}
                    {pending.map((item, index) => (
                        <div key={item.id} className="relative size-30 shrink-0 overflow-hidden rounded-lg">
                            {/* eslint-disable-next-line @next/next/no-img-element -- blob: preview */}
                            <img src={item.preview} alt="" className="size-full object-cover" />
                            <span className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-black/45 text-xs font-semibold text-white">
                                <Loader2 className="size-5 animate-spin" />
                                {index === 0 ? `${progress}%` : "Waiting"}
                            </span>
                        </div>
                    ))}
                </div>
            )}

            {message && <p data-field-error className="text-xs text-danger-red">{message}</p>}
        </div>
    );
}
