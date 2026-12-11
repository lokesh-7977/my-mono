import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import type { Context } from "hono";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { findWishlistIds, removeWishlistItem, saveWishlistItem } from "../repositories/wishlist.repository.js";
import { listWishlistPackages } from "../services/trek-package.service.js";
import ApiResponse from "../utils/api-response.js";
import { CustomError } from "../utils/custom-error.js";
import { logger } from "../utils/logger.js";
import { pageQuery } from "../utils/cursor-page.js";

export const wishlistRoutes = new OpenAPIHono();
const querySchema = pageQuery(z.string().datetime()).pick({ cursor: true, limit: true });
const params = z.object({ packageId: z.string().min(1) });
const security = [{ bearerAuth: [] }];
const json = (description: string, schema: z.ZodType) => ({
  description,
  content: { "application/json": { schema } },
});
const message = z.object({ success: z.boolean(), message: z.string() });
const errors = {
  400: json("Invalid request", message),
  401: json("Login required", message),
  500: json("Wishlist request failed", message),
};

function privateWishlist(handler: (c: Context, userId: string) => Promise<Response>) {
  return async (c: Context) => {
    c.header("Cache-Control", "private, no-store");
    try {
      return await handler(c, c.get("userId"));
    } catch (error) {
      if (error instanceof CustomError) return ApiResponse.error(error.message, error.statusCode).send(c);
      logger.error({ error }, "Wishlist request failed");
      return ApiResponse.error("Wishlist request failed", 500).send(c);
    }
  };
}

wishlistRoutes.openapi(createRoute({
  method: "get",
  path: "/",
  tags: ["Wishlist"],
  summary: "List saved public packages",
  security,
  middleware: [authMiddleware],
  request: { query: querySchema },
  responses: {
    ...errors,
    200: json("Saved packages, newest first", message.extend({
      data: z.array(z.object({ id: z.string(), isWishlisted: z.literal(true) }).passthrough()),
      nextCursor: z.string().nullable(),
      hasNextPage: z.boolean(),
    })),
  },
}), privateWishlist(async (c, userId) => {
  const { limit, cursor } = c.req.valid("query" as never) as z.infer<typeof querySchema>;
  const { items, nextCursor, hasNextPage } = await listWishlistPackages(userId, limit, cursor);
  return c.json({
    ...ApiResponse.success("Wishlist fetched successfully", items).toJSON(),
    nextCursor, hasNextPage,
  });
}) as any);

wishlistRoutes.openapi(createRoute({
  method: "get",
  path: "/ids",
  tags: ["Wishlist"],
  summary: "List saved public package IDs",
  security,
  middleware: [authMiddleware],
  responses: { ...errors, 200: json("Saved package IDs", message.extend({ data: z.array(z.string()) })) },
}), privateWishlist(async (c, userId) =>
  ApiResponse.success("Wishlist IDs fetched successfully", [...await findWishlistIds(userId)]).send(c),
) as any);

wishlistRoutes.openapi(createRoute({
  method: "put",
  path: "/{packageId}",
  tags: ["Wishlist"],
  summary: "Save a public package",
  security,
  middleware: [authMiddleware],
  request: { params },
  responses: { ...errors, 200: json("Package saved", message), 404: json("Package not found", message) },
}), privateWishlist(async (c, userId) => {
  await saveWishlistItem(userId, c.req.param("packageId")!);
  return ApiResponse.success("Package saved").send(c);
}) as any);

wishlistRoutes.openapi(createRoute({
  method: "delete",
  path: "/{packageId}",
  tags: ["Wishlist"],
  summary: "Remove a saved package",
  security,
  middleware: [authMiddleware],
  request: { params },
  responses: { ...errors, 200: json("Package removed", message) },
}), privateWishlist(async (c, userId) => {
  await removeWishlistItem(userId, c.req.param("packageId")!);
  return ApiResponse.success("Package removed").send(c);
}) as any);
