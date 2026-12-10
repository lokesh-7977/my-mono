import { z } from "@hono/zod-openapi";

/** ISO 639-1 ("hi") or ISO 639-3 ("bho"), lowercase. */
export const LanguageCodeSchema = z
  .string()
  .trim()
  .regex(/^[a-z]{2,3}$/, "Language code must be 2-3 lowercase letters (ISO 639)");

export const LanguageListQuerySchema = z.object({
  includeInactive: z
    .enum(["true", "false"])
    .transform((value) => value === "true")
    .optional()
    .openapi({ description: "Admin only: also list deactivated languages", example: "true" }),
});

export const CreateLanguageSchema = z.object({
  code: LanguageCodeSchema.openapi({ example: "gbm" }),
  name: z.string().trim().min(1).max(60).openapi({ example: "Garhwali" }),
  nativeName: z.string().trim().min(1).max(60).optional().openapi({ example: "गढ़वळि" }),
  sortOrder: z.number().int().min(0).max(1000).optional().openapi({ example: 30 }),
});

export const UpdateLanguageSchema = z.object({
  name: z.string().trim().min(1).max(60).optional(),
  nativeName: z.string().trim().min(1).max(60).nullable().optional(),
  sortOrder: z.number().int().min(0).max(1000).optional(),
  isActive: z.boolean().optional().openapi({
    description: "Deactivate instead of deleting; profiles that list it keep a valid value.",
  }),
});

export const LanguageIdParamSchema = z.object({
  id: z.string().min(1).openapi({ param: { name: "id", in: "path" } }),
});
