import { prisma } from "../utils/prisma.js";

import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import ApiResponse from "../utils/api-response.js";
import {
  confirmUploadController,
  deleteMediaController,
  getMediaController,
  presignUploadController,
} from "../controllers/upload.controller.js";
import {
  MediaIdParamSchema,
  PresignUploadSchema,
} from "../validators/upload.validator.js";

export const uploadRoutes = new OpenAPIHono({
  defaultHook: (result, c) => {
    if (!result.success) {
      const message =
        result.error.issues[0]?.message ?? "Invalid request";

      return ApiResponse.error(message, 400).send(c);
    }
  },
});

const ErrorSchema = z
  .object({
    success: z.boolean().openapi({ example: false }),
    message: z.string().openapi({ example: "Error message" }),
  })
  .openapi("UploadErrorResponse");

const SuccessSchema = z
  .object({
    success: z.boolean().openapi({ example: true }),
    message: z.string().openapi({ example: "Success message" }),
    data: z.any().optional(),
  })
  .openapi("UploadSuccessResponse");

const json = (schema: typeof ErrorSchema | typeof SuccessSchema) => ({
  content: { "application/json": { schema } },
});

const errors = (notFound: string) => ({
  400: { ...json(ErrorSchema), description: "Invalid request" },
  401: { ...json(ErrorSchema), description: "Unauthorized" },
  404: { ...json(ErrorSchema), description: notFound },
  500: { ...json(ErrorSchema), description: "Internal server error" },
});

const security = [{ bearerAuth: [] }];

uploadRoutes.openapi(
  createRoute({
    method: "post",
    path: "/presign",
    tags: ["Upload"],
    summary: "Create presigned R2 upload URL",
    description:
      "Validates file type/size/role for the purpose, records PENDING media, and returns a URL the client PUTs the file to (with the returned Content-Type header). Call confirm afterwards.",
    security,
    request: {
      body: {
        required: true,
        content: { "application/json": { schema: PresignUploadSchema } },
      },
    },
    responses: {
      201: { ...json(SuccessSchema), description: "Upload URL created" },
      ...errors("Not found"),
      403: { ...json(ErrorSchema), description: "Role cannot upload for this purpose" },
    },
    middleware: [authMiddleware],
  }),
  presignUploadController as any,
);

uploadRoutes.openapi(
  createRoute({
    method: "post",
    path: "/{mediaId}/confirm",
    tags: ["Upload"],
    summary: "Confirm file was uploaded to R2",
    security,
    request: { params: MediaIdParamSchema },
    responses: {
      200: { ...json(SuccessSchema), description: "Upload confirmed" },
      ...errors("Media not found"),
    },
    middleware: [authMiddleware],
  }),
  confirmUploadController as any,
);

uploadRoutes.openapi(
  createRoute({
    method: "get",
    path: "/{mediaId}",
    tags: ["Upload"],
    summary: "Get media by id (owner or admin)",
    security,
    request: { params: MediaIdParamSchema },
    responses: {
      200: { ...json(SuccessSchema), description: "Media fetched successfully" },
      ...errors("Media not found"),
    },
    middleware: [authMiddleware],
  }),
  getMediaController as any,
);

uploadRoutes.openapi(
  createRoute({
    method: "delete",
    path: "/{mediaId}",
    tags: ["Upload"],
    summary: "Delete media and its R2 object (owner or admin)",
    security,
    request: { params: MediaIdParamSchema },
    responses: {
      200: { ...json(SuccessSchema), description: "Media deleted successfully" },
      ...errors("Media not found"),
    },
    middleware: [authMiddleware],
  }),
  deleteMediaController as any,
);

uploadRoutes.openapi(createRoute({
  method: "get", path: "/certifications/{id}/download", tags: ["Upload"], summary: "Get an owner/staff-only certificate download link (5 minutes)",
  middleware: [authMiddleware], security,
  request: { params: z.object({ id: z.string().min(1) }) },
  responses: { 200: { ...json(SuccessSchema), description: "Private download" }, ...errors("Document not found") },
}), (async (c: import("hono").Context) => {
  const doc = await prisma.userCertification.findUnique({ where: { id: c.req.param("id")! } });
  if (!doc || (doc.userId !== c.get("userId") && c.get("role") !== "ADMIN")) return ApiResponse.error("Document not found", 404).send(c);
  if (!doc.certificateUrl.startsWith("private://")) return ApiResponse.error("Document awaits private-storage migration", 409).send(c);
  const { presignPrivateGet } = await import("../lib/r2.service.js");
  c.header("Cache-Control", "private, no-store");
  return ApiResponse.success("Download link", { url: await presignPrivateGet(doc.certificateUrl.slice(10)), expiresIn: 300 }).send(c);
}) as any);
