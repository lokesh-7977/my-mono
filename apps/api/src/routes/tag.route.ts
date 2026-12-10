/**
 * Managed tag vocabulary (package-tagging-checklist.md).
 * Mounted at /api/tag.
 */
import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import {
  createTagController,
  listTagsController,
  setPlatformPackageTagsController,
  updateTagController,
} from "../controllers/tag.controller.js";
import { authMiddleware, requireRole } from "../middlewares/auth.middleware.js";
import {
  CreateTagSchema,
  PackageIdParamSchema,
  SetPackageTagsSchema,
  TagIdParamSchema,
  TagListQuerySchema,
  UpdateTagSchema,
} from "../validators/tag.validator.js";

export const tagRoutes = new OpenAPIHono();

const ErrorSchema = z
  .object({ success: z.boolean(), message: z.string() })
  .openapi("TagErrorResponse");

const SuccessSchema = z
  .object({ success: z.boolean(), message: z.string(), data: z.any().optional() })
  .openapi("TagSuccessResponse");

const json = (schema: typeof ErrorSchema | typeof SuccessSchema) => ({
  content: { "application/json": { schema } },
});

const adminErrors = {
  400: { ...json(ErrorSchema), description: "Invalid request" },
  401: { ...json(ErrorSchema), description: "Unauthorized" },
  403: { ...json(ErrorSchema), description: "Forbidden - admin only" },
  500: { ...json(ErrorSchema), description: "Internal server error" },
};

tagRoutes.openapi(
  createRoute({
    method: "get",
    path: "/",
    tags: ["Tag"],
    summary: "List active tags (public)",
    description: "Vendor tags and platform badges, ordered by sortOrder then label. assignable=true returns only tags vendors can pick.",
    request: { query: TagListQuerySchema },
    responses: {
      200: { content: { "application/json": { schema: SuccessSchema.extend({ nextCursor: z.string().nullable(), hasNextPage: z.boolean() }) } }, description: "Tags fetched successfully" },
      400: { ...json(ErrorSchema), description: "Invalid filter" },
      500: { ...json(ErrorSchema), description: "Failed to fetch tags" },
    },
  }),
  listTagsController as any,
);

tagRoutes.openapi(
  createRoute({
    method: "post",
    path: "/",
    tags: ["Tag"],
    summary: "Create a tag (admin)",
    security: [{ bearerAuth: [] }],
    request: { body: { required: true, content: { "application/json": { schema: CreateTagSchema } } } },
    responses: {
      201: { ...json(SuccessSchema), description: "Tag created successfully" },
      ...adminErrors,
      409: { ...json(ErrorSchema), description: "A tag with this slug already exists" },
    },
    middleware: [authMiddleware, requireRole("ADMIN")],
  }),
  createTagController as any,
);

tagRoutes.openapi(
  createRoute({
    method: "patch",
    path: "/{id}",
    tags: ["Tag"],
    summary: "Update a tag (admin)",
    description: "Rename, reorder, deactivate, or change whether vendors may pick it. Platform badges stay non-assignable.",
    security: [{ bearerAuth: [] }],
    request: {
      params: TagIdParamSchema,
      body: { required: true, content: { "application/json": { schema: UpdateTagSchema } } },
    },
    responses: {
      200: { ...json(SuccessSchema), description: "Tag updated successfully" },
      ...adminErrors,
      404: { ...json(ErrorSchema), description: "Tag not found" },
    },
    middleware: [authMiddleware, requireRole("ADMIN")],
  }),
  updateTagController as any,
);

tagRoutes.openapi(
  createRoute({
    method: "put",
    path: "/package/{packageId}/platform",
    tags: ["Tag"],
    summary: "Set a package's platform badges (admin)",
    description: "Replaces the package's PLATFORM badges with the given slugs; vendor tags are kept.",
    security: [{ bearerAuth: [] }],
    request: {
      params: PackageIdParamSchema,
      body: { required: true, content: { "application/json": { schema: SetPackageTagsSchema } } },
    },
    responses: {
      200: { ...json(SuccessSchema), description: "Platform badges updated successfully" },
      ...adminErrors,
      404: { ...json(ErrorSchema), description: "Package not found" },
    },
    middleware: [authMiddleware, requireRole("ADMIN")],
  }),
  setPlatformPackageTagsController as any,
);
