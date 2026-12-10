/**
 * Staff-managed language options (onboarding/language-options-checklist.md).
 * Mounted at /api/language. No delete: deactivate with PATCH instead.
 */
import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import {
  createLanguageController,
  listLanguagesController,
  updateLanguageController,
} from "../controllers/language.controller.js";
import { authMiddleware, optionalAuthMiddleware, requireRole } from "../middlewares/auth.middleware.js";
import {
  CreateLanguageSchema,
  LanguageIdParamSchema,
  LanguageListQuerySchema,
  UpdateLanguageSchema,
} from "../validators/language.validator.js";

export const languageRoutes = new OpenAPIHono();

const ErrorSchema = z
  .object({ success: z.boolean(), message: z.string() })
  .openapi("LanguageErrorResponse");

const SuccessSchema = z
  .object({ success: z.boolean(), message: z.string(), data: z.any().optional() })
  .openapi("LanguageSuccessResponse");

const json = (schema: typeof ErrorSchema | typeof SuccessSchema) => ({
  content: { "application/json": { schema } },
});

const adminErrors = {
  400: { ...json(ErrorSchema), description: "Invalid request" },
  401: { ...json(ErrorSchema), description: "Unauthorized" },
  403: { ...json(ErrorSchema), description: "Forbidden - admin only" },
  500: { ...json(ErrorSchema), description: "Internal server error" },
};

languageRoutes.openapi(
  createRoute({
    method: "get",
    path: "/",
    tags: ["Language"],
    summary: "List languages (public)",
    description:
      "Active languages as { id, code, name, nativeName }, by sortOrder then name. Not paginated (under ~100 rows). includeInactive=true (admin token required) also returns deactivated ones with isActive and sortOrder.",
    request: { query: LanguageListQuerySchema },
    responses: {
      200: { ...json(SuccessSchema), description: "Languages fetched successfully" },
      403: { ...json(ErrorSchema), description: "includeInactive without an admin token" },
      500: { ...json(ErrorSchema), description: "Failed to fetch languages" },
    },
    middleware: [optionalAuthMiddleware],
  }),
  listLanguagesController as any,
);

languageRoutes.openapi(
  createRoute({
    method: "post",
    path: "/",
    tags: ["Language"],
    summary: "Create a language (admin)",
    security: [{ bearerAuth: [] }],
    request: { body: { required: true, content: { "application/json": { schema: CreateLanguageSchema } } } },
    responses: {
      201: { ...json(SuccessSchema), description: "Language created successfully" },
      ...adminErrors,
      409: { ...json(ErrorSchema), description: "A language with this code already exists" },
    },
    middleware: [authMiddleware, requireRole("ADMIN")],
  }),
  createLanguageController as any,
);

languageRoutes.openapi(
  createRoute({
    method: "patch",
    path: "/{id}",
    tags: ["Language"],
    summary: "Rename, reorder, activate or deactivate a language (admin)",
    security: [{ bearerAuth: [] }],
    request: {
      params: LanguageIdParamSchema,
      body: { required: true, content: { "application/json": { schema: UpdateLanguageSchema } } },
    },
    responses: {
      200: { ...json(SuccessSchema), description: "Language updated successfully" },
      ...adminErrors,
      404: { ...json(ErrorSchema), description: "Language not found" },
    },
    middleware: [authMiddleware, requireRole("ADMIN")],
  }),
  updateLanguageController as any,
);
