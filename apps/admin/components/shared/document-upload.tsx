"use client";

import { useRef, useState } from "react";
import { Eye, FileText, Loader2, Trash2, UploadCloud } from "lucide-react";
import { cn } from "@repo/ui/lib/utils";
import { useUpload } from "@/api/upload/upload.services";
import { UPLOAD_RULES, type MediaPurpose } from "@/api/upload/upload.types";

/** An uploaded document as a form stores it. */
export interface UploadedDocument {
    url: string;
    name: string;
    /** Bytes. */
    size: number;
}

interface DocumentUploadProps {
    value?: UploadedDocument | null;
    onChange?: (document: UploadedDocument | null) => void;
    /** Upload purpose (allowed types, size limit, storage folder), e.g. "CERTIFICATE". */
    purpose: MediaPurpose;
    error?: string;
}

const formatSize = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`);
const kinds = (mimeTypes: string[]) => mimeTypes.map((type) => (type === "application/pdf" ? "PDF" : type.split("/")[1]!.toUpperCase())).join(", ");

/**
 * One-file drag-and-drop uploader for documents (PDF or image). The file is
 * uploaded through /api/upload as soon as it is picked; the value is the
 * confirmed { url, name, size }. Plugs into FormField like the other shared inputs.
 */
export function DocumentUpload({ value = null, onChange, purpose, error }: DocumentUploadProps) {
    const inputRef = useRef<HTMLInputElement>(null);
    const { upload, isUploading, progress, error: uploadError } = useUpload(purpose);
    const [dragActive, setDragActive] = useState(false);
    const [uploadingName, setUploadingName] = useState<string | null>(null);
    const rule = UPLOAD_RULES[purpose];

    const handleFile = async (file: File | undefined) => {
        if (!file) return;
        setUploadingName(file.name);
        try {
            const media = await upload(file);
            onChange?.({ url: media.url, name: file.name, size: file.size });
        } catch {
            // useUpload exposes the message; shown below.
        } finally {
            setUploadingName(null);
        }
    };

    const onDrag = (event: React.DragEvent) => {
        event.preventDefault();
        setDragActive(event.type === "dragenter" || event.type === "dragover");
    };

    const message = uploadError ?? error;

    return (
        <div className="space-y-2">
            {value ? (
                <div className="flex items-center justify-between rounded-lg border border-border bg-white p-3 shadow-sm">
                    <div className="flex items-center gap-4 overflow-hidden">
                        <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary">
                            <FileText className="size-6 text-white" />
                        </div>
                        <div className="flex flex-col overflow-hidden">
                            <span className="truncate text-sm font-semibold text-foreground">{value.name}</span>
                            {/* 0 = unknown (a file saved earlier: the API keeps only its URL). */}
                            {value.size > 0 && <span className="mt-0.5 text-xs font-medium text-foreground/60">{formatSize(value.size)}</span>}
                        </div>
                    </div>
                    <div className="ml-4 flex shrink-0 items-center gap-5">
                        <a href={value.url} target="_blank" rel="noreferrer" aria-label="View document" className="text-subtle transition-colors hover:text-foreground/80">
                            <Eye className="size-5" />
                        </a>
                        <button type="button" onClick={() => onChange?.(null)} aria-label="Remove document" className="cursor-pointer text-danger-red transition-colors hover:text-red-600">
                            <Trash2 className="size-5" />
                        </button>
                    </div>
                </div>
            ) : (
                <button
                    type="button"
                    disabled={isUploading}
                    onClick={() => inputRef.current?.click()}
                    onDragEnter={onDrag}
                    onDragOver={onDrag}
                    onDragLeave={onDrag}
                    onDrop={(event) => {
                        onDrag(event);
                        if (!isUploading) void handleFile(event.dataTransfer.files[0]);
                    }}
                    className={cn(
                        "group flex min-h-22 w-full cursor-pointer items-center gap-3 rounded-2xl border-2 border-dashed px-5 text-left outline-none transition-all duration-200 focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-wait",
                        dragActive ? "border-primary bg-primary/5" : message ? "border-danger-red bg-surface" : "border-border-mint bg-surface hover:border-primary/50 hover:bg-primary/5",
                    )}
                >
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white shadow-xs">
                        {isUploading ? <Loader2 className="size-5 animate-spin text-primary" /> : <UploadCloud className="size-5 text-primary" />}
                    </span>
                    <span className="min-w-0">
                        <span className="block truncate text-sm font-bold text-foreground">
                            {isUploading ? `Uploading ${uploadingName ?? "file"}… ${progress}%` : dragActive ? "Drop your file here!" : <><span className="transition-colors group-hover:text-primary">Click</span> or drag file to upload</>}
                        </span>
                        <span className="block text-xs font-medium text-slate-500">
                            {kinds(rule.mimeTypes)} (Max. {Math.round(rule.maxBytes / (1024 * 1024))}MB)
                        </span>
                    </span>
                </button>
            )}
            <input
                ref={inputRef}
                type="file"
                accept={rule.mimeTypes.join(",")}
                className="hidden"
                onChange={(event) => {
                    void handleFile(event.target.files?.[0]);
                    event.target.value = "";
                }}
            />
            {message && <p data-field-error className="text-xs text-danger-red">{message}</p>}
        </div>
    );
}
