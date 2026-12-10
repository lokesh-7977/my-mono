import {
  createRoute,
  OpenAPIHono,
  z,
} from "@hono/zod-openapi";

import { getLocationById, getLocationChildren, getLocationPage, searchLocations, updateLocationContent } from "../controllers/location.controller.js";
import { authMiddleware, requireRole } from "../middlewares/auth.middleware.js";
import { LocationIdParamSchema, LocationSlugParamSchema, SearchLocationQuerySchema, UpdateLocationContentSchema } from "../validators/location.validator.js";

export const LocationRoutes =
  new OpenAPIHono();

const ErrorSchema = z
  .object({
    success: z.boolean().openapi({
      example: false,
    }),
    message: z.string().openapi({
      example: "Error message",
    }),
  })
  .openapi("LocationErrorResponse");

const SuccessSchema = z
  .object({
    success: z.boolean().openapi({
      example: true,
    }),
    message: z.string().openapi({
      example:
        "Locations fetched successfully",
    }),
    data: z.any().optional(),
  })
  .openapi("LocationSuccessResponse");

LocationRoutes.openapi(
  createRoute({
    method: "get",
    path: "/",

    tags: ["Location"],

    summary: "List or search locations by name",
    description: "Returns up to 20 locations sorted by name and id, with their current parents in root-first order. Supply nextCursor as cursor with the same filters to continue.",

      request: {
      query: SearchLocationQuerySchema,
    },


    responses: {
      200: {
        content: {
          "application/json": {
            schema: SuccessSchema.extend({ nextCursor: z.string().nullable(), hasNextPage: z.boolean() }),
          },
        },
        description:
          "Locations fetched successfully",
      },

      400: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Invalid location filter, cursor or limit",
      },

      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Failed to fetch locations",
      },
    },
  }),

  searchLocations as any,
);


LocationRoutes.openapi(
  createRoute({
    method: "get",

    path: "/{id}",

    tags: ["Location"],

    summary:
      "Get location by id with hierarchy",

    request: {
      params: LocationIdParamSchema,
    },

    responses: {
      200: {
        content: {
          "application/json": {
            schema: SuccessSchema,
          },
        },
        description:
          "Location fetched successfully",
      },

      404: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Location not found",
      },

      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Failed to fetch location",
      },
    },
  }),

  getLocationById as any,
);

LocationRoutes.openapi(
  createRoute({
    method: "get",

    path: "/{id}/children",

    tags: ["Location"],

    summary:
      "Get direct child locations",

    request: {
      params: LocationIdParamSchema,
      query: SearchLocationQuerySchema.omit({ parentId: true, withinId: true }),
    },

    responses: {
      200: {
        content: {
          "application/json": {
            schema: SuccessSchema.extend({ nextCursor: z.string().nullable(), hasNextPage: z.boolean() }),
          },
        },
        description:
          "Location children fetched successfully",
      },

      404: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Location not found",
      },

      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Failed to fetch location children",
      },
    },
  }),

  getLocationChildren as any,
);

// --- Location pages (apps/docs/checklists/location) -------------------------

LocationRoutes.openapi(
  createRoute({
    method: "get",
    path: "/slug/{slug}",
    tags: ["Location"],
    summary: "Get location page by slug",
    description:
      "Everything the /location/{slug} page needs: content (null when not written yet, see isCurated), ancestors from the top level down, nearby locations, and popular treks for this location, its children and its nearby locations.",
    request: {
      params: LocationSlugParamSchema,
    },
    responses: {
      200: {
        content: { "application/json": { schema: SuccessSchema } },
        description: "Location page fetched successfully",
      },
      404: {
        content: { "application/json": { schema: ErrorSchema } },
        description: "Location not found",
      },
      500: {
        content: { "application/json": { schema: ErrorSchema } },
        description: "Failed to fetch location page",
      },
    },
  }),

  getLocationPage as any,
);

LocationRoutes.openapi(
  createRoute({
    method: "patch",
    path: "/{id}",
    tags: ["Location"],
    summary: "Update location page content (admin)",
    description:
      "Sets the slug and page content of a location. All fields optional; send null to clear a text field. Slug must be unique.",
    security: [{ bearerAuth: [] }],
    request: {
      params: LocationIdParamSchema,
      body: {
        required: true,
        content: { "application/json": { schema: UpdateLocationContentSchema } },
      },
    },
    responses: {
      200: {
        content: { "application/json": { schema: SuccessSchema } },
        description: "Location content updated successfully",
      },
      400: {
        content: { "application/json": { schema: ErrorSchema } },
        description: "Invalid content (e.g. bad slug format or image URL)",
      },
      401: {
        content: { "application/json": { schema: ErrorSchema } },
        description: "Unauthorized",
      },
      403: {
        content: { "application/json": { schema: ErrorSchema } },
        description: "Forbidden - admin only",
      },
      404: {
        content: { "application/json": { schema: ErrorSchema } },
        description: "Location not found",
      },
      409: {
        content: { "application/json": { schema: ErrorSchema } },
        description: "Slug is already used by another location",
      },
      500: {
        content: { "application/json": { schema: ErrorSchema } },
        description: "Failed to update location content",
      },
    },
    middleware: [authMiddleware, requireRole("ADMIN")],
  }),

  updateLocationContent as any,
);
