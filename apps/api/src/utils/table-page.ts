import { z } from "@hono/zod-openapi";
import type { Context } from "hono";
import ApiResponse from "./api-response.js";

export const TableQuerySchema = z.object({
  search: z.string().trim().max(150).optional(),
  cursor: z.string().min(1).max(512).optional().openapi({
    description: "Pass the nextCursor from the preceding page, using the same search, filters and sort.",
  }),
  limit: z.coerce.number().int().min(1).max(20).default(20),
});
export type TableQuery = z.infer<typeof TableQuerySchema>;

export function tableWindow({ limit, cursor, page = 1 }: TableQuery & { page?: number }) {
  return {
    take: limit + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : { skip: (page - 1) * limit }),
  };
}

export function textMatch(search: string) {
  return { contains: search, mode: "insensitive" as const };
}

export function tablePage<T extends { id: string }>(rows: T[], limit: number) {
  const items = rows.slice(0, limit);
  const hasNextPage = rows.length > limit;
  return { items, hasNextPage, nextCursor: hasNextPage ? items[items.length - 1]!.id : null };
}

export function sendTablePage<T extends { id: string }>(c: Context, message: string, rows: T[], limit: number) {
  const { items, nextCursor, hasNextPage } = tablePage(rows, limit);
  return c.json({ ...ApiResponse.success(message, items).toJSON(), nextCursor, hasNextPage });
}
