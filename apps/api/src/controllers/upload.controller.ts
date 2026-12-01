import type { Context } from "hono";
import ApiResponse from "../utils/api-response.js";
import { logger } from "../utils/logger.js";
import { CustomError } from "../utils/custom-error.js";
import {
  confirmUploadService,
  deleteMediaService,
  getMediaService,
  presignUploadService,
} from "../services/upload.service.js";
import type { PresignUploadInput } from "../types/index.js";

const handleError = (
  c: Context,
  error: unknown,
  failureMessage: string,
  context: Record<string, unknown>,
): Response => {
  if (error instanceof CustomError) {
    logger.warn({ error, ...context }, failureMessage);

    return ApiResponse.error(error.message, error.statusCode).send(c);
  }

  logger.error({ error, ...context }, failureMessage);

  return ApiResponse.error(failureMessage, 500).send(c);
};

export const presignUploadController = async (
  c: Context,
): Promise<Response> => {
  const userId = c.get("userId");

  try {
    const body = c.req.valid("json" as never) as PresignUploadInput;

    const result = await presignUploadService(userId, c.get("role"), body);

    logger.info(
      { userId, mediaId: result.mediaId, purpose: body.purpose },
      "Upload URL created",
    );

    return ApiResponse.success("Upload URL created", result, 201).send(c);
  } catch (error) {
    return handleError(c, error, "Failed to create upload URL", { userId });
  }
};

export const confirmUploadController = async (
  c: Context,
): Promise<Response> => {
  const userId = c.get("userId");
  const mediaId = c.req.param("mediaId") ?? "";

  try {
    const result = await confirmUploadService(userId, c.get("role"), mediaId);

    logger.info({ userId, mediaId }, "Upload confirmed");

    return ApiResponse.success("Upload confirmed", result).send(c);
  } catch (error) {
    return handleError(c, error, "Failed to confirm upload", {
      userId,
      mediaId,
    });
  }
};

export const getMediaController = async (
  c: Context,
): Promise<Response> => {
  const userId = c.get("userId");
  const mediaId = c.req.param("mediaId") ?? "";

  try {
    const result = await getMediaService(userId, c.get("role"), mediaId);

    return ApiResponse.success("Media fetched successfully", result).send(c);
  } catch (error) {
    return handleError(c, error, "Failed to fetch media", {
      userId,
      mediaId,
    });
  }
};

export const deleteMediaController = async (
  c: Context,
): Promise<Response> => {
  const userId = c.get("userId");
  const mediaId = c.req.param("mediaId") ?? "";

  try {
    await deleteMediaService(userId, c.get("role"), mediaId);

    logger.info({ userId, mediaId }, "Media deleted");

    return ApiResponse.success("Media deleted successfully").send(c);
  } catch (error) {
    return handleError(c, error, "Failed to delete media", {
      userId,
      mediaId,
    });
  }
};
