import { parse as parseJson } from "secure-json-parse";
import { TableQuerySchema } from "../utils/table-page.js";
import { z } from "@hono/zod-openapi";

export type PagePosition = { key: string; id: string };

export function pageQuery(key: z.ZodString) {
  const position = z.object({ key, id: z.string().min(1) });
  return TableQuerySchema.extend({
    cursor: z.string().min(1).max(4096).transform((value, ctx) => {
      try {
        return position.parse(parseJson(Buffer.from(value, "base64url").toString("utf8")));
      } catch {
        ctx.addIssue({ code: "custom", message: "Invalid pagination cursor" });
        return z.NEVER;
      }
    }).optional(),
  });
}

export function cursorPage<T>(rows: T[], limit: number, position: (row: T) => PagePosition) {
  const items = rows.slice(0, limit);
  const hasNextPage = rows.length > limit;
  const nextCursor = hasNextPage
    ? Buffer.from(JSON.stringify(position(items[items.length - 1]!))).toString("base64url")
    : null;
  return { items, nextCursor, hasNextPage };
}
