import { z } from "@hono/zod-openapi";
import { MediaPurpose } from "@mono/database";

export const PresignUploadSchema = z.object({
  fileName: z
    .string()
    .trim()
    .min(1, "File name is required")
    .max(255, "File name is too long")
    .openapi({
      example: "kedarkantha-summit.jpg",
    }),

  mimeType: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, "MIME type is required")
    .openapi({
      example: "image/jpeg",
    }),

  size: z
    .number()
    .int("Size must be a whole number of bytes")
    .positive("Size must be greater than 0")
    .openapi({
      example: 245760,
      description: "File size in bytes",
    }),

  purpose: z.enum(MediaPurpose).openapi({
    example: "TREK_GALLERY",
  }),
});

export const MediaIdParamSchema = z.object({
  mediaId: z
    .string()
    .min(1)
    .openapi({
      param: {
        name: "mediaId",
        in: "path",
      },
      example: "0193a8f2-6c1e-7b3a-9f10-1f2e3d4c5b6a",
    }),
});

/** A media id from POST /api/upload, sent instead of its URL (admin access checklist §8). */
export const MediaIdSchema = z.string().trim().min(1).openapi({
  description: "Id of a confirmed upload of the caller (POST /api/upload, then /confirm).",
  example: "0199a0c2-6b33-71ee-a28b-993a58ba431c",
});

/** For refinements: a URL field and its media id field must not both be sent. */
export const bothSent = (a: unknown, b: unknown) => a !== undefined && b !== undefined;
