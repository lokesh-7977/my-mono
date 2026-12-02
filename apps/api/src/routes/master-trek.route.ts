import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";

import { CreateMasterTrekSchema, TrekCardListQuerySchema, UpdateMasterTrekSchema } from "../validators/master-trek.validator.js";


import { createMasterTrek, deleteMasterTrek, getFeaturedTreksController, getPopularTreksController, getAllMasterTreksAdmin, getAllMasterTreksUser, getAllMasterTreksVendor, getMasterTrekByIdAdmin, getMasterTrekByIdUser, getMasterTrekBySlugUser, getMasterTrekByIdVendor, updateMasterTrek, getTrekWeatherController, recomputeClimateProfileController } from "../controllers/master-trek.controller.js";

import {authMiddleware,requireRole} from "../middlewares/auth.middleware.js"

export const MasterTrekRoutes = new OpenAPIHono();



const ErrorSchema = z
    .object({
        success: z.boolean().openapi({ example: false }),
        message: z.string().openapi({ example: "Error message" }),
    })
    .openapi("ErrorResponse");

const SuccessSchema = z
    .object({
        success: z.boolean().openapi({ example: true }),
        message: z.string().openapi({ example: "Success message" }),
        data: z.any().optional(),
    })
    .openapi("SuccessResponse");




// Registered first: Hono matches in registration order, and /public/{id}
// would otherwise treat "featured" as a trek id.
MasterTrekRoutes.openapi(
  createRoute({
    method: "get",
    path: "/public/featured",
    tags: ["Master Trek"],
    summary: "Featured treks (public)",
    description:
      "Admin-curated treks for the homepage and trek page. Ordered by featuredRank, then most recently featured. Padded with the newest active treks when fewer are featured than requested.",
    request: { query: TrekCardListQuerySchema },
    responses: {
      200: { content: { "application/json": { schema: SuccessSchema } }, description: "Featured treks fetched successfully" },
      400: { content: { "application/json": { schema: ErrorSchema } }, description: "Invalid limit" },
      500: { content: { "application/json": { schema: ErrorSchema } }, description: "Failed to fetch featured treks" },
    },
  }),
  getFeaturedTreksController as any,
);

MasterTrekRoutes.openapi(
  createRoute({
    method: "get",
    path: "/public/popular",
    tags: ["Master Trek"],
    summary: "Popular treks (public)",
    description:
      "Most booked treks: CONFIRMED and COMPLETED bookings in the last 90 days, summed across all vendors' packages. Treks need at least 3 such bookings; the list can be shorter than limit or empty.",
    request: { query: TrekCardListQuerySchema },
    responses: {
      200: { content: { "application/json": { schema: SuccessSchema } }, description: "Popular treks fetched successfully" },
      400: { content: { "application/json": { schema: ErrorSchema } }, description: "Invalid limit" },
      500: { content: { "application/json": { schema: ErrorSchema } }, description: "Failed to fetch popular treks" },
    },
  }),
  getPopularTreksController as any,
);

MasterTrekRoutes.openapi(
  createRoute({
    method: "post",
    path: "/",

    tags: ["Trek"],

    summary: "Create master trek",

    security: [
      {
        bearerAuth: [],
      },
    ],

    request: {
      body: {
        content: {
          "application/json": {
            schema: CreateMasterTrekSchema,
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
        description: "Trek created successfully",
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
        description: "Forbidden - Admin only",
      },

      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Failed to create trek",
      },
    },

    middleware: [
      authMiddleware,
      requireRole("ADMIN"),
    ],
  }),

  createMasterTrek as any,
);


MasterTrekRoutes.openapi(
  createRoute({
    method: "patch",
    path: "/{id}",

    tags: ["Trek"],

    summary: "Update master trek",

    security: [
      {
        bearerAuth: [],
      },
    ],

    request: {
      params: z.object({
        id: z.string().min(1).openapi({
          example: "019abc123",
        }),
      }),

      body: {
        content: {
          "application/json": {
            schema: UpdateMasterTrekSchema,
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
        description: "Trek updated successfully",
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
        description: "Forbidden - Admin only",
      },

      404: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Trek not found",
      },

      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Failed to update trek",
      },
    },

    middleware: [
      authMiddleware,
      requireRole("ADMIN"),
    ],
  }),

  updateMasterTrek as any,
);





MasterTrekRoutes.openapi(
  createRoute({
    method: "delete",
    path: "/{id}",

    tags: ["Trek"],
    summary: "Delete master trek",

    security: [
      {
        bearerAuth: [],
      },
    ],

    request: {
      params: z.object({
        id: z.string().min(1).openapi({
          example:
            "01a06b03-00bf-790e-937b-32ec6617b322",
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
          "Trek deleted successfully",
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
          "Forbidden - Admin only",
      },

      404: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Trek not found",
      },

      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Failed to delete trek",
      },
    },

    middleware: [
      authMiddleware,
      requireRole("ADMIN"),
    ],
  }),

  deleteMasterTrek as any,
);


MasterTrekRoutes.openapi(
  createRoute({
    method: "get",
    path: "/",

    tags: ["Trek"],
    summary:
      "Get all master treks for Admin",

    security: [
      {
        bearerAuth: [],
      },
    ],

    request: {
      query: z.object({
        cursor: z
          .string()
          .optional()
          .openapi({
            example:
              "01a06b03-00bf-790e-937b-32ec6617b322",
          }),

        limit: z.coerce
          .number()
          .int()
          .min(1)
          .max(50)
          .default(10)
          .openapi({
            example: 10,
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
          "Treks fetched successfully",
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
          "Forbidden - Admin only",
      },

      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Failed to fetch treks",
      },
    },

    middleware: [
      authMiddleware,
      requireRole("ADMIN"),
    ],
  }),

  getAllMasterTreksAdmin as any,
);


MasterTrekRoutes.openapi(
  createRoute({
    method: "get",
    path: "/vendor",

    tags: ["Trek"],
    summary:
      "Get all master treks for vendor",

    security: [
      {
        bearerAuth: [],
      },
    ],

    request: {
      query: z.object({
        cursor: z
          .string()
          .optional()
          .openapi({
            example:
              "01a06b03-00bf-790e-937b-32ec6617b322",
          }),

        limit: z.coerce
          .number()
          .int()
          .min(1)
          .max(50)
          .default(10)
          .openapi({
            example: 10,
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
          "Treks fetched successfully",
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
          "Vendor access required",
      },

      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Failed to fetch treks",
      },
    },

    middleware: [
      authMiddleware,
      requireRole("VENDOR"),
    ],
  }),

  getAllMasterTreksVendor as any,
);



MasterTrekRoutes.openapi(
  createRoute({
    method: "get",
    path: "/vendor/{id}",

    tags: ["Trek"],
    summary: "Get master trek for vendor",

    security: [
      {
        bearerAuth: [],
      },
    ],

    request: {
      params: z.object({
        id: z.string().min(1).openapi({
          example:
            "01a06b03-00bf-790e-937b-32ec6617b322",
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
          "Trek fetched successfully",
      },

      401: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Unauthorized",
      },

      404: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Trek not found",
      },

      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Failed to fetch trek",
      },
    },

    middleware: [
      authMiddleware,
      requireRole("VENDOR"),
    ],
  }),

  getMasterTrekByIdVendor as any,
);



MasterTrekRoutes.openapi(
  createRoute({
    method: "get",
    path: "/public",

    tags: ["Trek"],
    summary: "Get all master treks for user",

    request: {
      query: z.object({
        cursor: z
          .string()
          .optional()
          .openapi({
            example:
              "01a06b03-00bf-790e-937b-32ec6617b322",
          }),

        limit: z.coerce
          .number()
          .int()
          .min(1)
          .max(50)
          .default(10)
          .openapi({
            example: 10,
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
          "Treks fetched successfully",
      },

      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Failed to fetch treks",
      },
    },
  }),

  getAllMasterTreksUser as any,
);



MasterTrekRoutes.openapi(
  createRoute({
    method: "get",
    path: "/public/slug/{slug}",

    tags: ["Trek"],
    summary: "Get master trek for user by slug",

    request: {
      params: z.object({
        slug: z.string().min(1).openapi({
          example: "kedarkantha-trek",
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
          "Trek fetched successfully",
      },

      404: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Trek not found",
      },

      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Failed to fetch trek",
      },
    },
  }),

  getMasterTrekBySlugUser as any,
);

MasterTrekRoutes.openapi(
  createRoute({
    method: "get",
    path: "/public/slug/{slug}/weather",
    tags: ["Trek"],
    summary: "Get weather conditions for a trek",
    description:
      "Stored climate profile plus a cached live snapshot. climate and current are independently nullable; provider failures never fail the request.",
    request: {
      params: z.object({
        slug: z.string().min(1).openapi({ example: "kedarkantha-trek" }),
      }),
    },
    responses: {
      200: {
        content: { "application/json": { schema: SuccessSchema } },
        description: "Weather fetched successfully",
      },
      404: {
        content: { "application/json": { schema: ErrorSchema } },
        description: "Trek not found",
      },
      500: {
        content: { "application/json": { schema: ErrorSchema } },
        description: "Failed to fetch weather",
      },
    },
  }),
  getTrekWeatherController as any,
);



MasterTrekRoutes.openapi(
  createRoute({
    method: "get",
    path: "/public/{id}",

    tags: ["Trek"],
    summary: "Get master trek for user",

    request: {
      params: z.object({
        id: z.string().min(1).openapi({
          example:
            "01a06b03-00bf-790e-937b-32ec6617b322",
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
          "Trek fetched successfully",
      },

      404: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Trek not found",
      },

      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Failed to fetch trek",
      },
    },
  }),

  getMasterTrekByIdUser as any,
);



MasterTrekRoutes.openapi(



  createRoute({
    method: "get",
    path: "/{id}",

    tags: ["Trek"],
    summary: "Get master trek for Admin by id",

    security: [
      {
        bearerAuth: [],
      },
    ],

    request: {
      params: z.object({
        id: z.string().min(1).openapi({
          example:
            "01a06b03-00bf-790e-937b-32ec6617b322",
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
          "Trek fetched successfully",
      },

      404: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Trek not found",
      },

      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Failed to fetch trek",
      },
    },

    middleware: [
      authMiddleware,
      requireRole("ADMIN"),
    ],
  }),

  getMasterTrekByIdAdmin as any,
);

MasterTrekRoutes.openapi(
  createRoute({
    method: "post",
    path: "/{id}/climate-profile/recompute",
    tags: ["Trek"],
    summary: "Recompute a trek's climate profile (admin)",
    description:
      "Fetches historical weather for the trek's coordinates, stores monthly averages, ideal window and risk scores. Run once when coordinates are set and after they change.",
    security: [{ bearerAuth: [] }],
    request: {
      params: z.object({
        id: z.string().min(1).openapi({ example: "01a06b03-00bf-790e-937b-32ec6617b322" }),
      }),
    },
    responses: {
      200: {
        content: { "application/json": { schema: SuccessSchema } },
        description: "Climate profile recomputed successfully",
      },
      400: {
        content: { "application/json": { schema: ErrorSchema } },
        description: "Trek has no coordinates",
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
        description: "Trek not found",
      },
      502: {
        content: { "application/json": { schema: ErrorSchema } },
        description: "Weather provider unavailable",
      },
    },
    middleware: [authMiddleware, requireRole("ADMIN")],
  }),
  recomputeClimateProfileController as any,
);