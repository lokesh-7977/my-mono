"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth/auth-context";
import { ApiError, confirmUpload, presignUpload, putToStorage } from "./upload.api";
import { UPLOAD_RULES, type MediaPurpose, type UploadedMedia } from "./upload.types";

const formatMb = (bytes: number) => `${Math.round(bytes / (1024 * 1024))} MB`;

/** The rule a file breaks for this purpose, or null when it can be uploaded. */
export function validateUpload(file: File, purpose: MediaPurpose): string | null {
  const rule = UPLOAD_RULES[purpose];
  if (!rule.mimeTypes.includes(file.type)) {
    const kinds = rule.mimeTypes.map((type) => type.split("/")[1]!.toUpperCase()).join(", ");
    return `Use a ${kinds} file.`;
  }
  if (file.size > rule.maxBytes) return `The file must be ${formatMb(rule.maxBytes)} or smaller.`;
  return null;
}

/**
 * Upload one file through our API: validate → presign → PUT to storage →
 * confirm. Resolves with the confirmed media ({ mediaId, url }).
 *
 *   const avatar = useUpload("AVATAR");
 *   const { url } = await avatar.upload(file);
 *
 * One hook instance tracks one upload at a time (progress, error). For several
 * files at once, use one instance per file.
 */
export function useUpload(purpose: MediaPurpose) {
  const { getAccessToken } = useAuth();
  const [progress, setProgress] = useState(0);

  const mutation = useMutation<UploadedMedia, Error, File>({
    mutationFn: async (file) => {
      const invalid = validateUpload(file, purpose);
      if (invalid) throw new ApiError(invalid, 400);
      setProgress(0);
      const presigned = await presignUpload({ fileName: file.name, mimeType: file.type, size: file.size, purpose }, await getAccessToken());
      await putToStorage(presigned.uploadUrl, file, presigned.headers, setProgress);
      // The upload can take a while: fetch the token again rather than reuse the first one.
      return confirmUpload(presigned.mediaId, await getAccessToken());
    },
  });

  return {
    /** Resolves with the media; rejects with an Error whose message is ready to show. */
    upload: mutation.mutateAsync,
    isUploading: mutation.isPending,
    /** 0–100 while the file is sent to storage. */
    progress,
    error: mutation.error?.message ?? null,
    reset: mutation.reset,
  };
}
