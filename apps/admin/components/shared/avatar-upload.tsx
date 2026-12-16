"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Pencil, Plus } from "lucide-react";
import { cn } from "@repo/ui/lib/utils";
import CameraPlus from "@/components/icons/camera-plus";
import { useUpload } from "@/api/upload/upload.services";
import { UPLOAD_RULES } from "@/api/upload/upload.types";

interface AvatarUploadProps {
  /** Confirmed upload URL, or "" when there is no photo yet. */
  value?: string;
  onChange?: (url: string) => void;
  title: string;
  description?: string;
  required?: boolean;
  error?: string;
}

/**
 * Round photo picker: choose a file, see it at once, upload it through
 * /api/upload (purpose AVATAR) and report the confirmed URL. Plugs into
 * FormField like the other shared inputs.
 */
export function AvatarUpload({ value = "", onChange, title, description, required, error }: AvatarUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const { upload, isUploading, progress, error: uploadError } = useUpload("AVATAR");
  /** Local preview while the file uploads, so the photo shows immediately. */
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setPreview(URL.createObjectURL(file));
    try {
      const media = await upload(file);
      onChange?.(media.url);
    } catch {
      // useUpload exposes the message; it is shown under the title.
    } finally {
      setPreview(null);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const shown = preview ?? (value || null);
  const message = error ?? uploadError;

  return (
    <div className="flex items-center">
      <div className="relative mr-5 size-28 shrink-0">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={isUploading}
          aria-label={shown ? "Change photo" : "Upload photo"}
          className={cn(
            "flex size-full cursor-pointer items-center justify-center overflow-hidden rounded-full border-2 border-dashed bg-[#F2F2F2] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-wait",
            message ? "border-danger-red" : shown ? "border-transparent" : "border-subtle",
          )}
        >
          {shown ? (
            // eslint-disable-next-line @next/next/no-img-element -- blob: preview or an uploaded file, not a static asset
            <img src={shown} alt="" className="size-full object-cover" />
          ) : (
            <CameraPlus className="size-8 text-subtle" />
          )}
          {isUploading && (
            <span className="absolute inset-0 flex flex-col items-center justify-center gap-1 rounded-full bg-black/45 text-xs font-semibold text-white">
              <Loader2 className="size-5 animate-spin" />
              {progress}%
            </span>
          )}
        </button>
        {/* Decorative badge: the round button above is the control (keyboard and screen readers). */}
        <span
          aria-hidden
          onClick={() => !isUploading && inputRef.current?.click()}
          className={cn(
            "absolute bottom-0 right-0.5 flex size-8 items-center justify-center rounded-full bg-primary text-primary-foreground transition-all duration-200",
            isUploading ? "opacity-50" : "cursor-pointer hover:bg-primary-300",
          )}
        >
          {shown ? <Pencil className="size-3.5" /> : <Plus className="size-4 stroke-4" />}
        </span>
        <input
          ref={inputRef}
          type="file"
          accept={UPLOAD_RULES.AVATAR.mimeTypes.join(",")}
          className="hidden"
          onChange={(event) => handleFile(event.target.files?.[0])}
        />
      </div>
      <div>
        <h5 className="text-lg font-semibold">
          {title}
          {required && "*"}
        </h5>
        {description && <p className="text-sm text-foreground/50">{description}</p>}
        <p data-field-error={message ? true : undefined} className={cn("mt-1 text-xs", message ? "text-danger-red" : "text-foreground/40")}>{message ?? "JPG, PNG or WebP, up to 5 MB."}</p>
      </div>
    </div>
  );
}
