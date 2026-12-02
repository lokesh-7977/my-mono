import type { Context, Next } from "hono";
import ApiResponse from "../utils/api-response.js";
import * as JwtService from "../lib/jwt.service.js";
import { UserRole } from "@mono/database";

export const authMiddleware = async (
  c: Context,
  next: Next,
): Promise<Response | void> => {
  const authHeader = c.req.header("Authorization");

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return ApiResponse.error(
      "Unauthorized - Missing token",
      401,
    ).send(c);
  }

  const token = authHeader.slice(7);

  try {
    const payload = await JwtService.verifyAccessToken(token);

    c.set("userId", payload.id);
    c.set("sessionId", payload.sessionId);
    c.set("role", payload.role);

    await next();
  } catch (error) {
    return ApiResponse.error(
      "Unauthorized - Invalid or expired token",
      401,
    ).send(c);
  }
};

export const requireRole =
  (...allowedRoles: UserRole[]) =>
    async (c: Context, next: Next): Promise<Response | void> => {
      const role = c.get("role");

      if (!role || !allowedRoles.includes(role)) {
        return ApiResponse.error(
          "Forbidden - Insufficient permissions",
          403,
        ).send(c);
      }

      await next();
    };

/**
 * For public endpoints that can use the user when present: a valid Bearer
 * token sets userId/role; a missing or invalid one is ignored.
 */
export const optionalAuthMiddleware = async (
  c: Context,
  next: Next,
): Promise<Response | void> => {
  const authHeader = c.req.header("Authorization");

  if (authHeader?.startsWith("Bearer ")) {
    try {
      const payload = await JwtService.verifyAccessToken(authHeader.slice(7));
      c.set("userId", payload.id);
      c.set("sessionId", payload.sessionId);
      c.set("role", payload.role);
    } catch {
      // Treat as an anonymous visitor.
    }
  }

  await next();
};
