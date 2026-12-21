import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import { getVendorBookingsController, getVendorDashboardController, getVendorPublicProfileController } from "../controllers/vendor.controller.js";
import { VendorBookingsQuerySchema, VendorIdParamSchema } from "../validators/vendor.validator.js";
import { authMiddleware, requireRole } from "../middlewares/auth.middleware.js";
import type { Context } from "hono";
import { getOwnTrekRoleRequestsService, requestTrekRoleService } from "../services/trek-role.service.js";
import { runAction } from "../utils/run-action.js";
import { CreateTrekRoleRequestSchema } from "../validators/trek-role.validator.js";
export const VendorRoutes = new OpenAPIHono();


const ErrorSchema = z.object({
	success: z.boolean(),
	message: z.string(),
});

const SuccessSchema = z.object({
	success: z.boolean(),
	message: z.string(),
	data: z.any().optional(),
});


const answer = (description: string, schema: z.ZodType = ErrorSchema) => ({
	description,
	content: { "application/json": { schema } },
});

VendorRoutes.openapi(createRoute({
	method: "get",
	path: "/trek-role-requests",
	tags: ["Vendor"],
	summary: "My trek role upgrade requests, newest first",
	security: [{ bearerAuth: [] }],
	middleware: [authMiddleware, requireRole("VENDOR")],
	responses: { 200: answer("Trek role requests", SuccessSchema), 401: answer("Unauthorized"), 403: answer("Not a vendor") },
}), ((c: Context) => runAction(c, "Failed to fetch trek role requests", async () => ({
	message: "Trek role requests fetched successfully",
	data: await getOwnTrekRoleRequestsService(c.get("userId")),
}))) as any);

VendorRoutes.openapi(createRoute({
	method: "post",
	path: "/trek-role-requests",
	tags: ["Vendor"],
	summary: "Ask for a (higher) trek role",
	description: "For approved vendors. Send the role's required certificates that staff have not approved before, as on POST /api/onboarding/certifications. Staff approve or reject the request; approval adds the role next to the current one.",
	security: [{ bearerAuth: [] }],
	middleware: [authMiddleware, requireRole("VENDOR")],
	request: { body: { required: true, content: { "application/json": { schema: CreateTrekRoleRequestSchema } } } },
	responses: {
		201: answer("Request sent", SuccessSchema),
		400: answer("Invalid body, or a required document is missing"),
		401: answer("Unauthorized"),
		403: answer("Not an approved vendor"),
		409: answer("The current role already covers it, or a request is under review"),
	},
}), ((c: Context) => runAction(c, "Failed to send the trek role request", async () => ({
	message: "Trek role request sent",
	data: await requestTrekRoleService(c.get("userId"), c.req.valid("json" as never)),
	status: 201,
}))) as any);

VendorRoutes.openapi(
	createRoute({
		method: "get",
		path: "/{vendorId}/public-profile",
		tags: ["Vendor"],
		summary: "Get vendor public profile",
		request: {
			params: VendorIdParamSchema,
		},
		responses: {
			200: {
				content: {
					"application/json": {
						schema: SuccessSchema,
					},
				},
				description: "Vendor profile fetched successfully",
			},
			400: {
				content: {
					"application/json": {
						schema: ErrorSchema,
					},
				},
				description: "Vendor ID is required",
			},
			404: {
				content: {
					"application/json": {
						schema: ErrorSchema,
					},
				},
				description: "Vendor not found",
			},
			500: {
				content: {
					"application/json": {
						schema: ErrorSchema,
					},
				},
				description: "Failed to fetch vendor profile",
			},
		},
	}),
	getVendorPublicProfileController as any,
);



VendorRoutes.openapi(
	createRoute({
		method: "get",
		path: "/dashboard",
		tags: ["Vendor"],
		summary: "Get vendor dashboard",
		security: [{ bearerAuth: [] }],
		responses: {
			200: {
				content: { "application/json": { schema: SuccessSchema } },
				description: "Vendor dashboard fetched successfully",
			},
			401: {
				content: { "application/json": { schema: ErrorSchema } },
				description: "Unauthorized",
			},
			403: {
				content: { "application/json": { schema: ErrorSchema } },
				description: "Vendor role required",
			},
			500: {
				content: { "application/json": { schema: ErrorSchema } },
				description: "Failed to fetch vendor dashboard",
			},
		},
		middleware: [authMiddleware, requireRole("VENDOR")],
	}),
	getVendorDashboardController as any,
);

VendorRoutes.openapi(
	createRoute({
		method: "get",
		path: "/bookings",
		tags: ["Vendor"],
		summary: "Get vendor bookings",
		security: [{ bearerAuth: [] }],
		request: {
			query: VendorBookingsQuerySchema,
		},
		responses: {
			200: {
				content: { "application/json": { schema: SuccessSchema } },
				description: "Vendor bookings fetched successfully",
			},
			400: {
				content: { "application/json": { schema: ErrorSchema } },
				description: "Invalid vendor bookings query",
			},
			401: {
				content: { "application/json": { schema: ErrorSchema } },
				description: "Unauthorized",
			},
			403: {
				content: { "application/json": { schema: ErrorSchema } },
				description: "Vendor role required",
			},
			500: {
				content: { "application/json": { schema: ErrorSchema } },
				description: "Failed to fetch vendor bookings",
			},
		},
		middleware: [authMiddleware, requireRole("VENDOR")],
	}),
	getVendorBookingsController as any,
)