import {
  createRoute,
  OpenAPIHono,
  z,
} from "@hono/zod-openapi";


import {
  authMiddleware,
  requireRole,
} from "../middlewares/auth.middleware.js";
import { CreateBalanceOrderSchema, CreatePaymentOrderSchema, VerifyPaymentSchema } from "../validators/payment.validator.js";
import { createBalanceOrderController, createPaymentOrderController, razorpayWebhookController, verifyPaymentController } from "../controllers/payment.controller.js";


export const PaymentRoutes = new OpenAPIHono();

const ErrorSchema = z
  .object({
    success: z.boolean().openapi({
      example: false,
    }),
    message: z.string().openapi({
      example: "Error message",
    }),
  })
  .openapi("PaymentErrorResponse");

const SuccessSchema = z
  .object({
    success: z.boolean().openapi({
      example: true,
    }),
    message: z.string().openapi({
      example: "Success message",
    }),
    data: z.any().optional(),
  })
  .openapi("PaymentSuccessResponse");


PaymentRoutes.openapi(
  createRoute({
    method: "post",
    path: "/create-order",

    tags: ["Payment"],

    summary: "Create Razorpay payment order",

    security: [
      {
        bearerAuth: [],
      },
    ],

    request: {
      body: {
        content: {
          "application/json": {
            schema: CreatePaymentOrderSchema,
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
          "Payment order created successfully",
      },

      400: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Invalid payment request or booking not eligible for payment",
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
          "Forbidden - Booking does not belong to user",
      },

      404: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Booking not found",
      },

      502: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Failed to create Razorpay order",
      },

      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Failed to create payment order",
      },
    },

    middleware: [
      authMiddleware,
      requireRole("USER"),
    ],
  }),

  createPaymentOrderController as any,
);


PaymentRoutes.openapi(
  createRoute({
    method: "post",
    path: "/verify",

    tags: ["Payment"],

    summary: "Verify checkout signature and read webhook-confirmed payment status",
    description: "Does not settle payments. Returns the current stored payment and booking status; paidAt is null until a captured webhook has been processed.",

    security: [
      {
        bearerAuth: [],
      },
    ],

    request: {
      body: {
        content: {
          "application/json": {
            schema: VerifyPaymentSchema,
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
          "Payment verified successfully",
      },

      400: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Invalid payment verification request",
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
          "Forbidden - Payment does not belong to user",
      },

      404: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Payment not found",
      },

      409: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Payment already verified or insufficient seats",
      },

      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Failed to verify payment",
      },
    },

    middleware: [
      authMiddleware,
      requireRole("USER"),
    ],
  }),

  verifyPaymentController as any,
);


PaymentRoutes.openapi(
  createRoute({
    method: "post",
    path: "/create-balance-order",

    tags: ["Payment"],

    summary:
      "Create Razorpay order for remaining booking balance",

    security: [
      {
        bearerAuth: [],
      },
    ],

    request: {
      body: {
        content: {
          "application/json": {
            schema: CreateBalanceOrderSchema,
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
          "Balance payment order created successfully",
      },

      400: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Balance payment cannot be created",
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
        description: "Booking not found",
      },

      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Failed to create balance payment order",
      },
    },

    middleware: [
      authMiddleware,
      requireRole("USER"),
    ],
  }),

  createBalanceOrderController as any,
);

PaymentRoutes.openapi(
  createRoute({
    method: "post",
    path: "/webhook",

    tags: ["Payment"],

    summary: "Handle Razorpay webhook",

    responses: {
      200: {
        content: {
          "application/json": {
            schema: SuccessSchema,
          },
        },
        description:
          "Webhook processed successfully",
      },

      400: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Invalid Razorpay webhook request",
      },

      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Failed to process Razorpay webhook",
      },
    },
  }),

  razorpayWebhookController as any,
);