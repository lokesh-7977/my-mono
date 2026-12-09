/** Mirrors MediaPurpose in packages/database/prisma/schema.prisma. */
export type MediaPurpose =
  | "AVATAR"
  | "REVIEW_IMAGE"
  | "TREK_COVER"
  | "TREK_GALLERY"
  | "TREK_VIDEO"
  | "PACKAGE_GALLERY"
  | "ITINERARY_IMAGE"
  | "CERTIFICATE"
  | "EXPERIENCE_PROOF"
  | "ICON";

export interface PresignUploadInput {
  fileName: string;
  mimeType: string;
  /** Bytes. */
  size: number;
  purpose: MediaPurpose;
}

/** POST /upload/presign. PUT the file to uploadUrl with these headers, then confirm. */
export interface PresignUploadResponse {
  mediaId: string;
  uploadUrl: string;
  key: string;
  /** Public URL once uploaded; what forms store today. */
  url: string;
  expiresIn: number;
  headers: Record<string, string>;
}

/** A file that went through presign → upload → confirm. */
export interface UploadedMedia {
  mediaId: string;
  url: string;
}

const MB = 1024 * 1024;
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const DOCUMENT_TYPES = [...IMAGE_TYPES, "application/pdf"];

/**
 * Client-side copy of MEDIA_RULES (apps/api/src/utils/media-rules.ts), to
 * reject a file before uploading it. The API still enforces the real rules.
 */
export const UPLOAD_RULES: Record<MediaPurpose, { mimeTypes: string[]; maxBytes: number }> = {
  AVATAR: { mimeTypes: IMAGE_TYPES, maxBytes: 5 * MB },
  REVIEW_IMAGE: { mimeTypes: IMAGE_TYPES, maxBytes: 5 * MB },
  TREK_COVER: { mimeTypes: IMAGE_TYPES, maxBytes: 5 * MB },
  TREK_GALLERY: { mimeTypes: IMAGE_TYPES, maxBytes: 5 * MB },
  PACKAGE_GALLERY: { mimeTypes: IMAGE_TYPES, maxBytes: 5 * MB },
  ITINERARY_IMAGE: { mimeTypes: IMAGE_TYPES, maxBytes: 5 * MB },
  TREK_VIDEO: { mimeTypes: ["video/mp4", "video/webm"], maxBytes: 100 * MB },
  CERTIFICATE: { mimeTypes: DOCUMENT_TYPES, maxBytes: 10 * MB },
  EXPERIENCE_PROOF: { mimeTypes: DOCUMENT_TYPES, maxBytes: 10 * MB },
  ICON: { mimeTypes: [...IMAGE_TYPES, "image/svg+xml"], maxBytes: 1 * MB },
};
