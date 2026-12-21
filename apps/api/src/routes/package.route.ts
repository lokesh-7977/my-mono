import { publicDeparturePage } from "../repositories/package.repository.js";
import { registerPackageBulkRoutes } from "./package-bulk.route.js";
import type { Context } from "hono";
import { requestDepartureCancellationService } from "../services/departure-cancellation.service.js";
import { runAction } from "../utils/run-action.js";
import { TableQuerySchema } from "../utils/table-page.js";
import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";

import {
  authMiddleware,
  requireRole,
} from "../middlewares/auth.middleware.js";
import { createPackageEnquiryController, listTrekPackagesController, addPackageItineraryDayController, bulkCancelPackageSchedulesController, cancelPackageScheduleController, completePackageScheduleController, createPackage, createPackageItineraryController, createPackageScheduleController, deactivatePackageController, deletePackageItineraryDayController, getMyActivitiesController, getPackageCreationContextsController, getPackageForOwnerController, getPackageItinerary, getPackageRoutes, getPackagesByLocationController, getPackageSchedulesController, getPublicPackageDetailController, getUpcomingDeparturesController, openPackageScheduleController, publishPackageController, searchPublicPackagesController, updatePackageBasics, updatePackageInclusionsController, updatePackageItineraryDayController, updatePackageScheduleController, updatePackageScheduleTypeController } from "../controllers/package.controller.js";
import { PublicPackageDetailQuerySchema, TrekPackagesParamSchema, TrekPackagesQuerySchema, BulkCancelPackageSchedulesSchema, CancelPackageScheduleSchema, CompletePackageScheduleParamsSchema, CreatePackageItinerarySchema, CreatePackageScheduleSchema, CreatePackageSchema, DeletePackageItineraryDayParamsSchema, GetMyActivitiesQuerySchema, GetPackageRoutesParamsSchema, LocationIdParamSchema, LocationPackagesQuerySchema, PackageItineraryDaySchema, PublicPackageDetailParamSchema, SearchPackagesQuerySchema, UpcomingDeparturesQuerySchema, UpdatePackageBasicsSchema, UpdatePackageInclusionsSchema, UpdatePackageItineraryDaySchema, UpdatePackageScheduleSchema, UpdatePackageScheduleTypeSchema } from "../validators/package.validator.js";


import { optionalAuthMiddleware } from "../middlewares/auth.middleware.js";
import { getPublicPackageFiltersController, listPublicPackagesController } from "../controllers/package.controller.js";
import { CreatePackageEnquirySchema, PackageEnquiryParamSchema } from "../validators/package-enquiry.validator.js";

import { setVendorPackageTagsController } from "../controllers/tag.controller.js";
import { SetPackageTagsSchema } from "../validators/tag.validator.js";

export const PackageRoutes = new OpenAPIHono();
registerPackageBulkRoutes(PackageRoutes);

const ErrorSchema = z
  .object({
    success: z.boolean().openapi({ example: false }),
    message: z.string().openapi({ example: "Error message" }),
  })
  .openapi("PackageErrorResponse");

const SuccessSchema = z
  .object({
    success: z.boolean().openapi({ example: true }),
    message: z.string().openapi({ example: "Success message" }),
    data: z.any().optional(),
  })
  .openapi("PackageSuccessResponse");

PackageRoutes.openapi(createRoute({
  method: "post",
  path: "/{id}/schedules/{scheduleId}/cancellation-request",
  tags: ["Package"],
  summary: "Ask staff to cancel a departure that has bookings",
  description: "While staff decide, the departure takes no bookings or payments. Approval cancels it, refunds every payment in full and emails the trekkers. A departure without bookings is cancelled directly (PATCH .../cancel).",
  security: [{ bearerAuth: [] }],
  middleware: [authMiddleware, requireRole("VENDOR", "ADMIN")],
  request: {
    params: z.object({ id: z.string().min(1), scheduleId: z.string().min(1) }),
    body: { required: true, content: { "application/json": { schema: CancelPackageScheduleSchema } } },
  },
  responses: {
    201: { content: { "application/json": { schema: SuccessSchema } }, description: "Request sent" },
    ...Object.fromEntries(Object.entries({
      400: "Invalid reason", 401: "Unauthorized", 403: "Not an editor of this package", 404: "Departure not found",
      409: "Started, finished or cancelled, without bookings, or already under review",
    }).map(([status, description]) => [status, { content: { "application/json": { schema: ErrorSchema } }, description }])),
  },
}), ((c: Context) => runAction(c, "Failed to request the cancellation", async () => ({
  message: "Cancellation requested",
  data: await requestDepartureCancellationService(c.get("userId"), c.req.param("id")!, c.req.param("scheduleId")!, c.req.valid("json" as never)),
  status: 201,
}))) as any);

PackageRoutes.openapi(createRoute({
  method: "get",
  path: "/public",
  tags: ["Package"],
  summary: "List published public packages across treks",
  middleware: [optionalAuthMiddleware],
  request: { query: TrekPackagesQuerySchema },
  responses: {
    200: { content: { "application/json": { schema: SuccessSchema.extend({
      total: z.number(),
      page: z.number(),
      limit: z.number(),
      nextCursor: z.string().nullable(),
      hasNextPage: z.boolean(),
    }) } }, description: "Public package cards" },
    400: { content: { "application/json": { schema: ErrorSchema } }, description: "Invalid filters" },
  },
}), listPublicPackagesController as any);

PackageRoutes.openapi(createRoute({
  method: "get",
  path: "/filters",
  tags: ["Package"],
  summary: "Filter options for public packages",
  responses: {
    200: { content: { "application/json": { schema: SuccessSchema } }, description: "Available filter options" },
  },
}), getPublicPackageFiltersController as any);


PackageRoutes.openapi(
  createRoute({
    method: "post",
    path: "/",

    tags: ["Package"],

    summary: "Create package draft",
    description:
      "Creates a draft on a master trek, copying its title, location, difficulty, duration and distance. Trek roles only, up to their level (Local Trail Guide Easy, Trek Leader Moderate, Mountaineer Pro); with teamId, up to the team's best trek-role member. Experience roles get 403. ADMIN may create on any trek (owned by the admin). Editable afterwards by the creator, every active member of the team, or ADMIN.",

    security: [
      {
        bearerAuth: [],
      },
    ],

    request: {
      body: {
        content: {
          "application/json": {
            schema: CreatePackageSchema,
          },
        },
      },
    },

    responses: {
      201: {
        content: {
          "application/json": {
            schema: SuccessSchema,
          },
        },
        description: "Package created successfully",
      },

      400: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Invalid request body",
      },

      401: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Unauthorized",
      },

      403: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Forbidden - Vendor only",
      },

      404: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Master trek not found",
      },

      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Failed to create package",
      },
    },

    middleware: [
      authMiddleware,
      requireRole("VENDOR", "ADMIN"),
    ],
  }),

  createPackage as any,
);


PackageRoutes.openapi(
  createRoute({
    method: "patch",
    path: "/{id}/basics",

    tags: ["Package"],

    summary: "Update package basics",
    description:
      "difficulty is not accepted (a package always has its master trek's). Send the gallery as galleryMediaIds (galleryImages is still accepted): confirmed PACKAGE_GALLERY uploads of the caller, or the master trek's own photos.",

    security: [
      {
        bearerAuth: [],
      },
    ],

    request: {
      params: z.object({
        id: z.string().openapi({
          example: "019c1234-5678-7abc-9def-123456789abc",
        }),
      }),

      body: {
        content: {
          "application/json": {
            schema: UpdatePackageBasicsSchema,
          },
        },
      },
    },

    responses: {
      200: {
        content: {
          "application/json": {
            schema: SuccessSchema,
          },
        },
        description: "Package basics updated successfully",
      },

      400: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Invalid request body",
      },

      401: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Unauthorized",
      },

      403: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Forbidden - Vendor only",
      },

      404: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Package or location not found",
      },

      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Failed to update package basics",
      },
    },

    middleware: [
      authMiddleware,
      requireRole("VENDOR", "ADMIN"),
    ],
  }),

  updatePackageBasics as any,
);

PackageRoutes.openapi(
  createRoute({
    method: "get",

    path: "/{id}/routes",

    tags: ["Package"],

    summary:
      "Get available trek routes for package",

    security: [
      {
        bearerAuth: [],
      },
    ],

    request: {
      query: TableQuerySchema,
      params: GetPackageRoutesParamsSchema,
    },

    responses: {
      200: {
        content: {
          "application/json": {
            schema: SuccessSchema.extend({ nextCursor: z.string().nullable(), hasNextPage: z.boolean() }),
          },
        },
        description:
          "Package routes fetched successfully",
      },

      400: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Invalid package ID",
      },

      401: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Unauthorized",
      },

      403: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Forbidden - Vendor can only access own package",
      },

      404: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Package not found",
      },

      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Failed to fetch package routes",
      },
    },

    middleware: [
      authMiddleware,
      requireRole("VENDOR", "ADMIN"),
    ],
  }),

  getPackageRoutes as any,
);

PackageRoutes.openapi(
  createRoute({
    method: "get",
    path: "/{id}/itinerary/{routeId}",

    tags: ["Package"],

    summary: "Get selected trek route itinerary for package prefill",

    security: [
      {
        bearerAuth: [],
      },
    ],

    request: {
      params: z.object({
        id: z.string().openapi({
          example:
            "01a0b469-20fb-795b-98ca-89e931968a12",
        }),

        routeId: z.string().openapi({
          example:
            "01a0b464-0c2e-76f7-943b-15c39886dd68",
        }),
      }),
    },

    responses: {
      200: {
        content: {
          "application/json": {
            schema: SuccessSchema,
          },
        },
        description:
          "Package itinerary fetched successfully",
      },

      400: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Invalid request",
      },

      401: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Unauthorized",
      },

      403: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Forbidden - Vendor can only access own package",
      },

      404: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Package or trek route not found",
      },

      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Failed to fetch package itinerary",
      },
    },

    middleware: [
      authMiddleware,
      requireRole("VENDOR", "ADMIN"),
    ],
  }),

  getPackageItinerary as any,
);

PackageRoutes.openapi(
  createRoute({
    method: "post",
    path: "/{id}/itinerary",

    tags: ["Package"],

    summary: "Create package itinerary",
    description:
      "routeId is optional: with it, the route is recorded as the template the days started from and ascent/descent are prefilled from it; without it, the itinerary is built from scratch. The days are the vendor's own and are not compared with the route. durationDays is set to the number of days. startLocation, endLocation and duration are optional. Images: imageMediaIds (or imageUrls) of the caller's ITINERARY_IMAGE uploads or the trek's route photos. itineraryType: MULTI_DAY (numbered days) or SINGLE_DAY (timed stops: dayNumber is the stop's order and every stop needs a time, HH:MM, in order); defaults to the route's type, else MULTI_DAY, and may differ from it. A single-day itinerary counts as 1 day; set durationHours on PATCH /basics.",

    security: [
      {
        bearerAuth: [],
      },
    ],

    request: {
      params: z.object({
        id: z.string().openapi({
          example:
            "01a0b469-20fb-795b-98ca-89e931968a12",
        }),
      }),

      body: {
        content: {
          "application/json": {
            schema: CreatePackageItinerarySchema,
          },
        },
      },
    },

    responses: {
      201: {
        content: {
          "application/json": {
            schema: SuccessSchema,
          },
        },
        description:
          "Package itinerary created successfully",
      },

      400: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Invalid itinerary data",
      },

      401: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Unauthorized",
      },

      403: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Forbidden - Vendor only",
      },

      404: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Package not found",
      },

      409: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Package itinerary already exists",
      },

      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Failed to create package itinerary",
      },
    },

    middleware: [
      authMiddleware,
      requireRole("VENDOR", "ADMIN"),
    ],
  }),

  createPackageItineraryController as any,
);

PackageRoutes.openapi(
  createRoute({
    method: "patch",

    path: "/{id}/itinerary/{dayId}",

    tags: ["Package"],

    summary: "Update package itinerary day",

    security: [
      {
        bearerAuth: [],
      },
    ],

    request: {
      params: z.object({
        id: z.string().openapi({
          example:
            "01a0b469-20fb-795b-98ca-89e931968a12",
        }),

        dayId: z.string().openapi({
          example:
            "01a0c123-4567-789a-bcde-123456789abc",
        }),
      }),

      body: {
        content: {
          "application/json": {
            schema:
              UpdatePackageItineraryDaySchema,
          },
        },
      },
    },

    responses: {
      200: {
        content: {
          "application/json": {
            schema: SuccessSchema,
          },
        },
        description:
          "Package itinerary day updated successfully",
      },

      400: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Invalid itinerary data",
      },

      401: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Unauthorized",
      },

      403: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Forbidden - Vendor only",
      },

      404: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Package or itinerary day not found",
      },

      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Failed to update package itinerary day",
      },
    },

    middleware: [
      authMiddleware,
      requireRole("VENDOR", "ADMIN"),
    ],
  }),

  updatePackageItineraryDayController as any,
);


PackageRoutes.openapi(
  createRoute({
    method: "delete",

    path: "/{id}/itinerary/{dayId}",

    tags: ["Package"],

    summary: "Delete package itinerary day",
    description:
      "Updates durationDays to the new number of days.",

    security: [
      {
        bearerAuth: [],
      },
    ],

    request: {
      params: DeletePackageItineraryDayParamsSchema,
    },

    responses: {
      200: {
        content: {
          "application/json": {
            schema: SuccessSchema,
          },
        },
        description:
          "Package itinerary day deleted successfully",
      },

      400: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Invalid request",
      },

      401: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Unauthorized",
      },

      403: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Forbidden - Vendor only",
      },

      404: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Package or itinerary day not found",
      },

      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Failed to delete package itinerary day",
      },
    },

    middleware: [
      authMiddleware,
      requireRole("VENDOR", "ADMIN"),
    ],
  }),

  deletePackageItineraryDayController as any,
);


PackageRoutes.openapi(
  createRoute({
    method: "post",

    path: "/{id}/itinerary/day",

    tags: ["Package"],

    summary: "Add itinerary day to package",
    description:
      "Updates durationDays to the new number of days.",

    security: [
      {
        bearerAuth: [],
      },
    ],

    request: {
      params: z.object({
        id: z
          .string()
          .min(1, "Package ID is required")
          .openapi({
            example:
              "01a0b469-20fb-795b-98ca-89e931968a12",
          }),
      }),

      body: {
        content: {
          "application/json": {
            schema: PackageItineraryDaySchema,
          },
        },
      },
    },

    responses: {
      201: {
        content: {
          "application/json": {
            schema: SuccessSchema,
          },
        },
        description:
          "Package itinerary day added successfully",
      },

      400: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Invalid itinerary day data",
      },

      401: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Unauthorized",
      },

      403: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Forbidden - Vendor can only update own package",
      },

      404: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Package not found",
      },

      409: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Itinerary day number already exists",
      },

      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Failed to add package itinerary day",
      },
    },

    middleware: [
      authMiddleware,
      requireRole("VENDOR", "ADMIN"),
    ],
  }),

  addPackageItineraryDayController as any,
);

PackageRoutes.openapi(
  createRoute({
    method: "patch",

    path: "/{id}/inclusions",

    tags: ["Package"],

    summary:
      "Update package inclusions and requirements",
    description:
      "Also takes defaultPrice (rupees per trekker) and defaultGroupSize, the estimates that prefill each new departure; null clears them.",

    security: [
      {
        bearerAuth: [],
      },
    ],

    request: {
      params: z.object({
        id: z
          .string()
          .min(1, "Package ID is required")
          .openapi({
            example:
              "01a0b469-20fb-795b-98ca-89e931968a12",
          }),
      }),

      body: {
        content: {
          "application/json": {
            schema:
              UpdatePackageInclusionsSchema,
          },
        },
      },
    },

    responses: {
      200: {
        content: {
          "application/json": {
            schema: SuccessSchema,
          },
        },
        description:
          "Package inclusions and requirements updated successfully",
      },

      400: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Invalid request data",
      },

      401: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Unauthorized",
      },

      403: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Forbidden - Vendor can only update own package",
      },

      404: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Package not found",
      },

      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Failed to update package inclusions and requirements",
      },
    },

    middleware: [
      authMiddleware,
      requireRole("VENDOR", "ADMIN"),
    ],
  }),

  updatePackageInclusionsController as any,
);

PackageRoutes.openapi(
  createRoute({
    method: "post",

    path: "/{id}/schedules",

    tags: ["Package"],

    summary: "Create package schedule",
    description:
      "Price and seats default to the package's defaultPrice (single price) and defaultGroupSize (maxParticipants) when not sent; minParticipants defaults to 1. 400 when neither the request nor the package has a group size.",

    security: [
      {
        bearerAuth: [],
      },
    ],

    request: {
      params: z.object({
        id: z
          .string()
          .min(1, "Package ID is required")
          .openapi({
            example:
              "01a0b469-20fb-795b-98ca-89e931968a12",
          }),
      }),

      body: {
        content: {
          "application/json": {
            schema: CreatePackageScheduleSchema,
          },
        },
      },
    },

    responses: {
      201: {
        content: {
          "application/json": {
            schema: SuccessSchema,
          },
        },
        description:
          "Package schedule created successfully",
      },

      400: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Invalid schedule data",
      },

      401: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Unauthorized",
      },

      403: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Forbidden - Vendor can only manage own package",
      },

      404: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Package not found",
      },

      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Failed to create package schedule",
      },
    },

    middleware: [
      authMiddleware,
      requireRole("VENDOR", "ADMIN"),
    ],
  }),

  createPackageScheduleController as any,
);


PackageRoutes.openapi(
  createRoute({
    method: "get",

    path: "/{id}/schedules",

    tags: ["Package"],

    summary: "Get package schedules",

    security: [
      {
        bearerAuth: [],
      },
    ],

    request: {
      query: TableQuerySchema,
      params: z.object({
        id: z
          .string()
          .min(1, "Package ID is required")
          .openapi({
            example:
              "01a0b469-20fb-795b-98ca-89e931968a12",
          }),
      }),
    },

    responses: {
      200: {
        content: {
          "application/json": {
            schema: SuccessSchema.extend({ nextCursor: z.string().nullable(), hasNextPage: z.boolean() }),
          },
        },
        description:
          "Package schedules fetched successfully",
      },

      400: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Invalid request data",
      },

      401: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Unauthorized",
      },

      403: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Forbidden - Vendor can only view own package schedules",
      },

      404: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Package not found",
      },

      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Failed to fetch package schedules",
      },
    },

    middleware: [
      authMiddleware,
      requireRole("VENDOR", "ADMIN"),
    ],
  }),

  getPackageSchedulesController as any,
);



PackageRoutes.openapi(
  createRoute({
    method: "patch",

    path: "/{id}/schedule-type",

    tags: ["Package"],

    summary: "Update package schedule type",

    security: [
      {
        bearerAuth: [],
      },
    ],

    request: {
      params: z.object({
        id: z
          .string()
          .min(1, "Package ID is required")
          .openapi({
            example:
              "01a0b469-20fb-795b-98ca-89e931968a12",
          }),
      }),

      body: {
        content: {
          "application/json": {
            schema: UpdatePackageScheduleTypeSchema,
          },
        },
      },
    },

    responses: {
      200: {
        content: {
          "application/json": {
            schema: SuccessSchema,
          },
        },
        description:
          "Package schedule type updated successfully",
      },

      400: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Invalid schedule type",
      },

      401: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Unauthorized",
      },

      403: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Forbidden - Vendor can only update own package",
      },

      404: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Package not found",
      },

      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Failed to update package schedule type",
      },
    },

    middleware: [
      authMiddleware,
      requireRole("VENDOR", "ADMIN"),
    ],
  }),

  updatePackageScheduleTypeController as any,
);

PackageRoutes.openapi(
  createRoute({
    method: "patch",

    path: "/{id}/schedules/{scheduleId}/cancel",

    tags: ["Package"],

    summary: "Cancel package schedule",

    security: [
      {
        bearerAuth: [],
      },
    ],

    request: {
      params: z.object({
        id: z
          .string()
          .min(1, "Package ID is required")
          .openapi({
            example:
              "01a0b469-20fb-795b-98ca-89e931968a12",
          }),

        scheduleId: z
          .string()
          .min(1, "Schedule ID is required")
          .openapi({
            example:
              "01a0b469-20fb-795b-98ca-89e931968a13",
          }),
      }),

      body: {
        content: {
          "application/json": {
            schema: CancelPackageScheduleSchema,
          },
        },
      },
    },

    responses: {
      200: {
        content: {
          "application/json": {
            schema: SuccessSchema,
          },
        },
        description:
          "Package schedule cancelled successfully",
      },

      400: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Invalid request or schedule cannot be cancelled",
      },

      401: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Unauthorized",
      },

      403: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Forbidden - Vendor can only manage own package",
      },

      404: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Package or schedule not found",
      },

      409: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Package schedule is already cancelled",
      },

      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Failed to cancel package schedule",
      },
    },

    middleware: [
      authMiddleware,
      requireRole("VENDOR", "ADMIN"),
    ],
  }),

  cancelPackageScheduleController as any,
);

PackageRoutes.openapi(
  createRoute({
    method: "post",

    path: "/{id}/schedules/bulk-cancel",

    tags: ["Package"],

    summary: "Bulk cancel package schedules",

    security: [
      {
        bearerAuth: [],
      },
    ],

    request: {
      params: z.object({
        id: z
          .string()
          .min(1, "Package ID is required")
          .openapi({
            example:
              "01a0b469-20fb-795b-98ca-89e931968a12",
          }),
      }),

      body: {
        content: {
          "application/json": {
            schema:
              BulkCancelPackageSchedulesSchema,
          },
        },
      },
    },

    responses: {
      200: {
        content: {
          "application/json": {
            schema: SuccessSchema,
          },
        },
        description:
          "Package schedules cancelled successfully",
      },

      400: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Invalid request or completed schedule cannot be cancelled",
      },

      401: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Unauthorized",
      },

      403: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Forbidden - Vendor can only manage own package",
      },

      404: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Package or one or more schedules not found",
      },

      409: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "One or more schedules are already cancelled",
      },

      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Failed to cancel package schedules",
      },
    },

    middleware: [
      authMiddleware,
      requireRole("VENDOR", "ADMIN"),
    ],
  }),

  bulkCancelPackageSchedulesController as any,
);

PackageRoutes.openapi(
  createRoute({
    method: "patch",

    path: "/{id}/schedules/{scheduleId}",

    tags: ["Package"],

    summary: "Update package schedule",

    security: [
      {
        bearerAuth: [],
      },
    ],

    request: {
      params: z.object({
        id: z
          .string()
          .min(1, "Package ID is required")
          .openapi({
            example:
              "01a0b469-20fb-795b-98ca-89e931968a12",
          }),

        scheduleId: z
          .string()
          .min(1, "Schedule ID is required")
          .openapi({
            example:
              "01a0b469-20fb-795b-98ca-89e931968a13",
          }),
      }),

      body: {
        content: {
          "application/json": {
            schema: UpdatePackageScheduleSchema,
          },
        },
      },
    },

    responses: {
      200: {
        content: {
          "application/json": {
            schema: SuccessSchema,
          },
        },
        description:
          "Package schedule updated successfully",
      },

      400: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Invalid schedule data",
      },

      401: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Unauthorized",
      },

      403: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Forbidden - Vendor can only update own package",
      },

      404: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Package or schedule not found",
      },

      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Failed to update package schedule",
      },
    },

    middleware: [
      authMiddleware,
      requireRole("VENDOR", "ADMIN"),
    ],
  }),

  updatePackageScheduleController as any,
);



PackageRoutes.openapi(
  createRoute({
    method: "patch",

    path: "/{id}/schedules/{scheduleId}/open",

    tags: ["Package"],

    summary: "Open package schedule",

    security: [
      {
        bearerAuth: [],
      },
    ],

    request: {
      params: z.object({
        id: z
          .string()
          .min(1, "Package ID is required")
          .openapi({
            example:
              "01a0b469-20fb-795b-98ca-89e931968a12",
          }),

        scheduleId: z
          .string()
          .min(1, "Schedule ID is required")
          .openapi({
            example:
              "01a0b469-20fb-795b-98ca-89e931968a13",
          }),
      }),
    },

    responses: {
      200: {
        content: {
          "application/json": {
            schema: SuccessSchema,
          },
        },
        description:
          "Package schedule opened successfully",
      },

      400: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Schedule cannot be opened",
      },

      401: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Unauthorized",
      },

      403: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Forbidden - Vendor can only manage own package",
      },

      404: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Package or schedule not found",
      },

      409: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Package schedule is already open",
      },

      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Failed to open package schedule",
      },
    },

    middleware: [
      authMiddleware,
      requireRole("VENDOR", "ADMIN"),
    ],
  }),

  openPackageScheduleController as any,
);

PackageRoutes.openapi(
  createRoute({
    method: "patch",

    path: "/{packageId}/schedules/{scheduleId}/complete",

    tags: ["Package"],
    summary: "Complete package schedule",

    security: [{ bearerAuth: [] }],

    request: {
      params: CompletePackageScheduleParamsSchema,
    },

    responses: {
      200: {
        content: { "application/json": { schema: SuccessSchema } },
        description: "Package schedule completed successfully",
      },
      400: {
        content: { "application/json": { schema: ErrorSchema } },
        description: "Schedule cannot be completed",
      },
      401: {
        content: { "application/json": { schema: ErrorSchema } },
        description: "Unauthorized",
      },
      403: {
        content: { "application/json": { schema: ErrorSchema } },
        description: "Not authorized to complete this trek",
      },
      404: {
        content: { "application/json": { schema: ErrorSchema } },
        description: "Package schedule not found",
      },
      500: {
        content: { "application/json": { schema: ErrorSchema } },
        description: "Failed to complete package schedule",
      },
    },

     middleware: [
      authMiddleware,
      requireRole("VENDOR", "ADMIN"),
    ],
  }),

  completePackageScheduleController as any,
);



PackageRoutes.openapi(
  createRoute({
    method: "post",

    path: "/{id}/publish",

    tags: ["Package"],

    summary: "Publish package",
    description:
      "No departure is needed: a published package without one is listed without a price (trekkers can enquire) and becomes bookable once a departure opens. Requires title, location, duration, difficulty, at least one itinerary day, at least 5 gallery photos, inclusions or exclusions, a packing list and the fitness and experience requirement; a 400 lists what is missing (GET /{id} returns it as missingForPublish).",

    security: [
      {
        bearerAuth: [],
      },
    ],

    request: {
      params: z.object({
        id: z
          .string()
          .min(1, "Package ID is required")
          .openapi({
            example:
              "01a0b469-20fb-795b-98ca-89e931968a12",
          }),
      }),
    },

    responses: {
      200: {
        content: {
          "application/json": {
            schema: SuccessSchema,
          },
        },
        description:
          "Package published successfully",
      },

      400: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Package is incomplete or cannot be published",
      },

      401: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Unauthorized",
      },

      403: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Forbidden - Vendor can only manage own package",
      },

      404: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Package not found",
      },

      409: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Package is already published",
      },

      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Failed to publish package",
      },
    },

    middleware: [
      authMiddleware,
      requireRole("VENDOR", "ADMIN"),
    ],
  }),

  publishPackageController as any,
);

PackageRoutes.openapi(
  createRoute({
    method: "patch",

    path: "/{id}/deactivate",

    tags: ["Package"],

    summary: "Deactivate package",

    security: [
      {
        bearerAuth: [],
      },
    ],

    request: {
      params: z.object({
        id: z
          .string()
          .min(1, "Package ID is required")
          .openapi({
            example:
              "01a0b469-20fb-795b-98ca-89e931968a12",
          }),
      }),
    },

    responses: {
      200: {
        content: {
          "application/json": {
            schema: SuccessSchema,
          },
        },
        description:
          "Package deactivated successfully",
      },

      400: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Package cannot be deactivated",
      },

      401: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Unauthorized",
      },

      403: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Forbidden - Vendor can only manage own package",
      },

      404: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Package not found",
      },

      409: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Package is already deactivated",
      },

      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Failed to deactivate package",
      },
    },

    middleware: [
      authMiddleware,
      requireRole("VENDOR", "ADMIN"),
    ],
  }),

  deactivatePackageController as any,
);


PackageRoutes.openapi(
  createRoute({
    method: "get",

    path: "/my-activities",

    tags: ["Package"],

    summary: "Get vendor my activities",

    security: [
      {
        bearerAuth: [],
      },
    ],

    request: {
      query: GetMyActivitiesQuerySchema,
    },

    responses: {
      200: {
        content: {
          "application/json": {
            schema: SuccessSchema,
          },
        },
        description:
          "My activities fetched successfully",
      },

      401: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Unauthorized",
      },

      403: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Forbidden - Vendor access required",
      },

      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Failed to fetch my activities",
      },
    },

    middleware: [
      authMiddleware,
      requireRole("VENDOR", "ADMIN"),
    ],
  }),

  getMyActivitiesController as any,
);


PackageRoutes.openapi(
  createRoute({
    method: "get",

    path: "/search",
    middleware: [optionalAuthMiddleware],

    tags: ["Package"],

    summary: "Search public packages",

    request: {
      query: SearchPackagesQuerySchema,
    },

    responses: {
      200: {
        content: {
          "application/json": {
            schema: SuccessSchema,
          },
        },
        description:
          "Packages fetched successfully",
      },

      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Failed to fetch packages",
      },
    },
  }),

  searchPublicPackagesController as any,
);


PackageRoutes.openapi(
  createRoute({
    method: "get",
    path: "/public/{id}",
    middleware: [optionalAuthMiddleware],
    tags: ["Package"],
    summary: "Get public package detail",
    description: "startingPrice covers every open departure. Pass months to receive only the first months of schedules; nextFrom is then the from of GET /public/{id}/departures.",

    request: {
      params: PublicPackageDetailParamSchema,
      query: PublicPackageDetailQuerySchema,
    },

    responses: {
      200: {
        content: {
          "application/json": {
            schema: SuccessSchema,
          },
        },
        description: "Package fetched successfully",
      },

      404: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Package not found",
      },

      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Failed to fetch package",
      },
    },
  }),

  getPublicPackageDetailController as any,
);


PackageRoutes.openapi(
  createRoute({
    method: "get",
    path: "/location/{locationId}",
    middleware: [optionalAuthMiddleware],
    tags: ["Package"],
    summary: "Get public packages by location",

    request: {
      params: LocationIdParamSchema,
      query: LocationPackagesQuerySchema,
    },

    responses: {
      200: {
        content: {
          "application/json": {
            schema: SuccessSchema,
          },
        },
        description: "Packages fetched successfully",
      },

      404: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Location not found",
      },

      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Failed to fetch packages",
      },
    },
  }),

  getPackagesByLocationController as any,
);


PackageRoutes.openapi(
  createRoute({
    method: "get",
    path: "/upcoming-departures",
    tags: ["Package"],
    summary: "Get upcoming departures by earliest available date per package",
    description: "Search package title, trek name, or location. Returns at most 20 packages. Pass nextCursor as cursor with the same search to continue.",

    request: {
      query: UpcomingDeparturesQuerySchema,
    },

    responses: {
      200: {
        content: {
          "application/json": {
            schema: SuccessSchema.extend({ nextCursor: z.string().nullable(), hasNextPage: z.boolean() }),
          },
        },
        description:
          "Upcoming departures fetched successfully",
      },

      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Failed to fetch upcoming departures",
      },
    },
  }),
  getUpcomingDeparturesController as any,
);

PackageRoutes.openapi(
  createRoute({
    method: "get",
    path: "/creation-contexts",
    tags: ["Package"],
    summary: "Get available package creation contexts",
    description: "Accounts the caller can create trek packages from, each with its maxDifficulty. A trek-role vendor (Local Trail Guide, Trek Leader, Mountaineer) gets an INDIVIDUAL context; experience roles don't. Each team with at least one approved trek-role member gets a TEAM context at its best trek-role member's level. Staff (ADMIN) get an INDIVIDUAL context with vendorType null and maxDifficulty PRO.",

    security: [
      {
        bearerAuth: [],
      },
    ],

    responses: {
      200: {
        content: {
          "application/json": {
            schema: SuccessSchema,
          },
        },
        description:
          "Package creation contexts fetched successfully",
      },

      401: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Unauthorized",
      },

      403: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Approved vendor profile is required",
      },

      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Failed to fetch package creation contexts",
      },
    },

    middleware: [
      authMiddleware,
      requireRole("VENDOR", "ADMIN"),
    ],
  }),

  getPackageCreationContextsController as any,
);

PackageRoutes.openapi(
  createRoute({
    method: "get",
    path: "/master-trek/{masterTrekId}",
    middleware: [optionalAuthMiddleware],
    tags: ["Package"],
    summary: "Packages for a trek (public)",
    description:
      "Published public packages of one active trek, with filters and sort. Default sort is most booked (CONFIRMED + COMPLETED bookings in the last 90 days). Packages without a price, rating or bookings sort last.",
    request: {
      params: TrekPackagesParamSchema,
      query: TrekPackagesQuerySchema,
    },
    responses: {
      200: { content: { "application/json": { schema: SuccessSchema } }, description: "Trek packages fetched successfully" },
      400: { content: { "application/json": { schema: ErrorSchema } }, description: "Invalid filters" },
      404: { content: { "application/json": { schema: ErrorSchema } }, description: "Trek not found" },
      500: { content: { "application/json": { schema: ErrorSchema } }, description: "Failed to fetch trek packages" },
    },
  }),
  listTrekPackagesController as any,
);


PackageRoutes.openapi(
  createRoute({
    method: "post",
    path: "/{packageId}/enquiries",
    tags: ["Package"],
    summary: "Send an enquiry about a package (public)",
    description:
      "Stores the enquiry, emails the visitor a confirmation and notifies the Scoutripper team. Login is optional: a valid Bearer token links the enquiry to the user. Email failures do not fail the request.",
    security: [{ bearerAuth: [] }, {}],
    request: {
      params: PackageEnquiryParamSchema,
      body: {
        required: true,
        content: { "application/json": { schema: CreatePackageEnquirySchema } },
      },
    },
    responses: {
      201: { content: { "application/json": { schema: SuccessSchema } }, description: "Enquiry sent successfully" },
      400: { content: { "application/json": { schema: ErrorSchema } }, description: "Invalid enquiry (email, phone, lengths)" },
      404: { content: { "application/json": { schema: ErrorSchema } }, description: "Package not found (or not published and public)" },
      500: { content: { "application/json": { schema: ErrorSchema } }, description: "Failed to send enquiry" },
    },
    middleware: [optionalAuthMiddleware],
  }),
  createPackageEnquiryController as any,
);


PackageRoutes.openapi(
  createRoute({
    method: "put",
    path: "/{id}/tags",
    tags: ["Package"],
    summary: "Set the vendor's tags on a package",
    description:
      "Replaces the package's vendor tags with the given slugs (active, vendor-assignable tags only; see GET /api/tag?assignable=true). Platform badges are kept.",
    security: [{ bearerAuth: [] }],
    request: {
      params: z.object({ id: z.string().min(1).openapi({ param: { name: "id", in: "path" } }) }),
      body: { required: true, content: { "application/json": { schema: SetPackageTagsSchema } } },
    },
    responses: {
      200: { content: { "application/json": { schema: SuccessSchema } }, description: "Package tags updated successfully" },
      400: { content: { "application/json": { schema: ErrorSchema } }, description: "Unknown, inactive or platform tag, or more than 10" },
      401: { content: { "application/json": { schema: ErrorSchema } }, description: "Unauthorized" },
      403: { content: { "application/json": { schema: ErrorSchema } }, description: "Not the package owner / not a vendor" },
      404: { content: { "application/json": { schema: ErrorSchema } }, description: "Package not found" },
      500: { content: { "application/json": { schema: ErrorSchema } }, description: "Failed to update package tags" },
    },
    middleware: [authMiddleware, requireRole("VENDOR", "ADMIN")],
  }),
  setVendorPackageTagsController as any,
);


// Registered last so the static paths above (/public, /search, /my-activities,
// /creation-contexts, ...) are matched first.
PackageRoutes.openapi(
  createRoute({
    method: "get",
    path: "/{id}",
    tags: ["Package"],
    summary: "Get a package for its editors (resume a draft)",
    description:
      "For the package's editors (the creator of a personal package, every active member of a team package, or ADMIN), in any status: basics, inclusions, default price and group size, itinerary days, the master trek summary, the route template (null when built from scratch), the number of departures and what publish still needs (missingForPublish). difficulty is always the master trek's.",
    security: [{ bearerAuth: [] }],
    request: { params: PublicPackageDetailParamSchema },
    responses: {
      200: { content: { "application/json": { schema: SuccessSchema } }, description: "Package fetched successfully" },
      401: { content: { "application/json": { schema: ErrorSchema } }, description: "Unauthorized" },
      403: { content: { "application/json": { schema: ErrorSchema } }, description: "Not an editor of this package" },
      404: { content: { "application/json": { schema: ErrorSchema } }, description: "Package not found" },
      500: { content: { "application/json": { schema: ErrorSchema } }, description: "Failed to fetch package" },
    },
    middleware: [authMiddleware, requireRole("VENDOR", "ADMIN")],
  }),
  getPackageForOwnerController as any,
);

PackageRoutes.openapi(createRoute({
  method: "get", path: "/public/{id}/departures", tags: ["Package"],
  summary: "List available departures by UTC calendar month",
  request: { params: z.object({ id: z.string().min(1) }), query: z.object({ from: z.iso.date().optional(), months: z.coerce.number().int().min(1).max(12).default(6) }) },
  responses: { 200: { description: "Available schedules and nextFrom", content: { "application/json": { schema: SuccessSchema } } }, 404: { description: "Package not found" } },
}), async c => {
  const { from, months } = c.req.valid("query");
  const data = await publicDeparturePage(c.req.valid("param").id, from, months);
  return data ? c.json({ success: true, data }, 200) : c.json({ success: false, message: "Package not found" }, 404);
});
