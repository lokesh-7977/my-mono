import type { UserRole } from "@mono/database";
import { uuidv7 } from "uuidv7";
import config from "../config/index.js";
import * as R2Service from "../lib/r2.service.js";
import {
  createMedia,
  deleteMediaById,
  findMediaById,
  markMediaUploaded,
} from "../repositories/upload.repository.js";
import type {
  MediaResponse,
  PresignUploadInput,
  PresignUploadResponse,
} from "../types/upload.js";
import { CustomError } from "../utils/custom-error.js";
import { assertUploadAllowed, buildMediaKey } from "../utils/media-rules.js";

const MEDIA_NOT_FOUND = "Media not found";

const findAccessibleMedia = async (
  userId: string,
  role: UserRole,
  mediaId: string,
  allowAdmin: boolean,
): Promise<MediaResponse> => {
  const media = await findMediaById(mediaId);

  const canAccess =
    media &&
    (media.ownerId === userId || (allowAdmin && role === "ADMIN"));

  if (!canAccess) {
    throw new CustomError(MEDIA_NOT_FOUND, 404);
  }

  return media;
};

export const presignUploadService = async (
  userId: string,
  role: UserRole,
  input: PresignUploadInput,
): Promise<PresignUploadResponse> => {
  assertUploadAllowed(input.purpose, input.mimeType, input.size, role);

  const id = uuidv7();
  // Full key, root folder included (e.g. "v2-test/avatar/<user>/<id>.png").
  const key = R2Service.rootedKey(buildMediaKey(input.purpose, userId, id, input.mimeType));

  const uploadUrl = await R2Service.presignPut(
    key,
    input.mimeType,
    input.size,
    input.purpose === "CERTIFICATE",
  );

  const media = await createMedia({
    id,
    ownerId: userId,
    key,
    url: input.purpose === "CERTIFICATE" ? `private://${key}` : R2Service.publicUrl(key),
    purpose: input.purpose,
    mimeType: input.mimeType,
    size: input.size,
    originalName: input.fileName,
  });

  return {
    mediaId: media.id,
    uploadUrl,
    key: media.key,
    url: media.url,
    expiresIn: config.R2_PRESIGN_EXPIRY_SECONDS,
    headers: {
      "Content-Type": media.mimeType,
    },
  };
};

export const confirmUploadService = async (
  userId: string,
  role: UserRole,
  mediaId: string,
): Promise<MediaResponse> => {
  const media = await findAccessibleMedia(userId, role, mediaId, false);

  if (media.status === "UPLOADED") {
    return media;
  }

  const object = await R2Service.headObject(media.key, media.url.startsWith("private://"));

  if (!object) {
    throw new CustomError("File not uploaded yet", 400);
  }

  if (object.size !== media.size) {
    throw new CustomError(
      `Uploaded file size (${object.size} bytes) does not match declared size (${media.size} bytes)`,
      400,
    );
  }

  if (object.contentType?.toLowerCase() !== media.mimeType) {
    throw new CustomError(
      `Uploaded file type (${object.contentType ?? "unknown"}) does not match declared type (${media.mimeType})`,
      400,
    );
  }

  return markMediaUploaded(media.id);
};

export const getMediaService = async (
  userId: string,
  role: UserRole,
  mediaId: string,
): Promise<MediaResponse> => {
  const media = await findAccessibleMedia(userId, role, mediaId, true);
  return media.url.startsWith("private://") ? { ...media, url: await R2Service.presignPrivateGet(media.key) } : media;
};

export const deleteMediaService = async (
  userId: string,
  role: UserRole,
  mediaId: string,
): Promise<void> => {
  const media = await findAccessibleMedia(userId, role, mediaId, true);

  await R2Service.deleteObject(media.key, media.url.startsWith("private://"));
  await deleteMediaById(media.id);
};
