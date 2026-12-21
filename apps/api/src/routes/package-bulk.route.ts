import { createRoute, z } from "@hono/zod-openapi";
import type { OpenAPIHono } from "@hono/zod-openapi";
import { authMiddleware, requireRole } from "../middlewares/auth.middleware.js";
import { ReplaceItinerarySchema, SaveSchedulesSchema } from "../validators/package-bulk.validator.js";
import { CalendarError, closePackageService, deleteDraftService, replaceItineraryService, saveSchedulesService } from "../services/package-bulk.service.js";
import { CustomError } from "../utils/custom-error.js";
import { logger } from "../utils/logger.js";

export const registerPackageBulkRoutes = (app: OpenAPIHono) => {
  for (const spec of [
    { method: "put" as const, path: "/{id}/itinerary", schema: ReplaceItinerarySchema, summary: "Replace the entire itinerary atomically", run: replaceItineraryService },
    { method: "put" as const, path: "/{id}/schedules", schema: SaveSchedulesSchema, summary: "Create and update departures atomically", run: saveSchedulesService },
    { method: "delete" as const, path: "/{id}", schema: undefined, summary: "Delete a draft package", run: deleteDraftService },
    { method: "patch" as const, path: "/{id}/close", schema: undefined, summary: "Close a package for good; refused (409) while a departure that has not ended has bookings. Empty upcoming departures are cancelled", run: closePackageService },
  ]) {
    app.openapi(createRoute({
      method: spec.method, path: spec.path, tags: ["Package"], summary: spec.summary,
      security: [{ bearerAuth: [] }], middleware: [authMiddleware, requireRole("VENDOR", "ADMIN")],
      request: { params: z.object({ id: z.string().min(1) }), ...(spec.schema && { body: { content: { "application/json": { schema: spec.schema } } } }) },
      responses: Object.fromEntries([200, 400, 403, 404, 409, 500].map(status => [status, { description: status === 200 ? "Saved" : "Request failed", content: { "application/json": { schema: z.object({ success: z.boolean(), message: z.string().optional(), data: z.any().optional(), errors: z.array(z.object({ list: z.enum(["create", "update"]), index: z.number(), message: z.string() })).optional() }) } } }])),
    }), (async (c: any) => {
      try {
        const input = spec.schema ? c.req.valid("json") : undefined;
        const data = await (spec.run as Function)(c.get("userId"), c.req.param("id"), input);
        return c.json({ success: true, data }, 200);
      } catch (error) {
        if (error instanceof CustomError) return c.json({ success: false, message: error.message, ...(error instanceof CalendarError && { errors: error.errors }) }, error.statusCode);
        if (typeof error === "object" && error !== null && "code" in error && ["P2034", "P2002"].includes(String(error.code))) return c.json({ success: false, message: "Concurrent change; reload and retry" }, 409);
        logger.error({ error }, "Package bulk operation failed");
        return c.json({ success: false, message: "Unable to save package" }, 500);
      }
    }) as any);
  }
};
