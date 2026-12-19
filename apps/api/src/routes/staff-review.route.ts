import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import type { Context } from "hono";
import {
  approveCancellationRequestController,
  approveTrekRoleRequestController,
  listCancellationRequestsController,
  listTrekRoleRequestsController,
  rejectCancellationRequestController,
  rejectTrekRoleRequestController,
  setEcoRatingController,
} from "../controllers/staff-review.controller.js";
import { authMiddleware, requireRole } from "../middlewares/auth.middleware.js";
import { ApproveCancellationSchema, RejectCancellationSchema } from "../validators/departure-cancellation.validator.js";
import { EcoRatingSchema } from "../validators/package.validator.js";
import { RejectTrekRoleRequestSchema, ReviewQueueQuerySchema } from "../validators/trek-role.validator.js";

/** Staff decisions, mounted under /api/admin. */
export const staffReviewRoutes = new OpenAPIHono();

const answer = (description: string) => ({
  description,
  content: { "application/json": { schema: z.object({ statusCode: z.number(), success: z.boolean(), message: z.string(), data: z.any().optional() }) } },
});
const params = z.object({ id: z.string().min(1) });

const staffRoute = (
  spec: {
    method: "get" | "patch";
    path: string;
    summary: string;
    description?: string;
    body?: z.ZodType;
    errors: Record<number, string>;
  },
  controller: (c: Context) => Promise<Response>,
) => {
  staffReviewRoutes.openapi(createRoute({
    method: spec.method,
    path: spec.path,
    tags: ["Staff Review"],
    summary: spec.summary,
    description: spec.description,
    security: [{ bearerAuth: [] }],
    middleware: [authMiddleware, requireRole("ADMIN")],
    request: {
      ...(spec.method === "get" ? { query: ReviewQueueQuerySchema } : { params }),
      ...(spec.body && { body: { required: true, content: { "application/json": { schema: spec.body } } } }),
    },
    responses: {
      200: answer(spec.summary),
      ...Object.fromEntries(
        Object.entries({ 401: "Unauthorized", 403: "Staff only", 500: "Request failed", ...spec.errors })
          .map(([status, description]) => [status, answer(description)]),
      ),
    },
  }), controller as any);
};

staffRoute({
  method: "get",
  path: "/departure-cancellations",
  summary: "Departure cancellation requests",
  description: "Oldest first, PENDING unless another status is asked for. Each has the reason, the departure, its bookings, trekkers and the amount to refund. data: { items, nextCursor, hasNextPage }.",
  errors: {},
}, listCancellationRequestsController);
staffRoute({
  method: "patch",
  path: "/departure-cancellations/{id}/approve",
  summary: "Cancel the departure and refund everyone",
  description: "Cancels the departure with all of its bookings, refunds every payment in full through Razorpay and emails the trekkers. Can't be undone.",
  body: ApproveCancellationSchema,
  errors: { 404: "Request not found", 409: "Already decided, or the departure has started" },
}, approveCancellationRequestController);
staffRoute({
  method: "patch",
  path: "/departure-cancellations/{id}/reject",
  summary: "Keep the departure",
  body: RejectCancellationSchema,
  errors: { 404: "Request not found", 409: "Already decided" },
}, rejectCancellationRequestController);

staffRoute({
  method: "get",
  path: "/trek-role-requests",
  summary: "Trek role upgrade requests",
  description: "Oldest first, PENDING unless another status is asked for, with the vendor and the documents sent. Open a document with GET /api/upload/certifications/{id}/download. data: { items, nextCursor, hasNextPage }.",
  errors: {},
}, listTrekRoleRequestsController);
staffRoute({
  method: "patch",
  path: "/trek-role-requests/{id}/approve",
  summary: "Add the trek role to the vendor",
  description: "The onboarding role stays. Approves the documents sent with the request.",
  errors: { 404: "Request not found", 409: "Already decided" },
}, approveTrekRoleRequestController);
staffRoute({
  method: "patch",
  path: "/trek-role-requests/{id}/reject",
  summary: "Decline a trek role",
  body: RejectTrekRoleRequestSchema,
  errors: { 404: "Request not found", 409: "Already decided" },
}, rejectTrekRoleRequestController);

staffRoute({
  method: "patch",
  path: "/packages/{id}/eco-rating",
  summary: "Set a package's eco rating",
  body: EcoRatingSchema,
  errors: { 404: "Package not found" },
}, setEcoRatingController);
