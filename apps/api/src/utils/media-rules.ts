import type { MediaPurpose, UserRole } from "@mono/database";
import { CustomError } from "./custom-error.js";

const MB = 1024 * 1024;

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const ALL_ROLES: UserRole[] = ["USER", "VENDOR", "ADMIN"];
const VENDOR_ROLES: UserRole[] = ["VENDOR", "ADMIN"];

type MediaRule = {
    mimeTypes: string[];
    maxBytes: number;
    roles: UserRole[];
};

const imageRule = (roles: UserRole[]): MediaRule => ({
    mimeTypes: IMAGE_TYPES,
    maxBytes: 5 * MB,
    roles,
});

const documentRule: MediaRule = {
    mimeTypes: [...IMAGE_TYPES, "application/pdf"],
    maxBytes: 10 * MB,
    roles: ALL_ROLES,
};

export const MEDIA_RULES: Record<MediaPurpose, MediaRule> = {
    AVATAR: imageRule(ALL_ROLES),
    REVIEW_IMAGE: imageRule(ALL_ROLES),
    TREK_COVER: imageRule(VENDOR_ROLES),
    TREK_GALLERY: imageRule(VENDOR_ROLES),
    PACKAGE_GALLERY: imageRule(VENDOR_ROLES),
    ITINERARY_IMAGE: imageRule(VENDOR_ROLES),
    TREK_VIDEO: {
        mimeTypes: ["video/mp4", "video/webm"],
        maxBytes: 100 * MB,
        roles: VENDOR_ROLES,
    },
    CERTIFICATE: documentRule,
    EXPERIENCE_PROOF: documentRule,
    ICON: {
        mimeTypes: [...IMAGE_TYPES, "image/svg+xml"],
        maxBytes: 1 * MB,
        roles: VENDOR_ROLES,
    },
};

export const EXT_BY_MIME: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/svg+xml": "svg",
    "video/mp4": "mp4",
    "video/webm": "webm",
    "application/pdf": "pdf",
};

export const assertUploadAllowed = (
    purpose: MediaPurpose,
    mimeType: string,
    size: number,
    role: UserRole,
): void => {
    const rule = MEDIA_RULES[purpose];

    if (!rule) {
        throw new CustomError(`Unknown upload purpose: ${purpose}`, 400);
    }

    if (!Number.isInteger(size) || size <= 0) {
        throw new CustomError("Size must be a positive whole number of bytes", 400);
    }

    if (!rule.roles.includes(role)) {
        throw new CustomError(
            `Your role cannot upload files for ${purpose}`,
            403,
        );
    }

    if (!rule.mimeTypes.includes(mimeType)) {
        throw new CustomError(
            `File type ${mimeType} is not allowed for ${purpose}. Allowed: ${rule.mimeTypes.join(", ")}`,
            400,
        );
    }

    if (size > rule.maxBytes) {
        throw new CustomError(
            `File exceeds the ${rule.maxBytes / MB} MB limit for ${purpose}`,
            400,
        );
    }
};

export const buildMediaKey = (
    purpose: MediaPurpose,
    userId: string,
    id: string,
    mimeType: string,
): string => `${purpose.toLowerCase()}/${userId}/${id}.${EXT_BY_MIME[mimeType]}`;
