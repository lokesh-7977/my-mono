import { TableQuerySchema } from "../utils/table-page.js";
import { z } from "@hono/zod-openapi";

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const slugSchema = z
  .string()
  .trim()
  .regex(SLUG, "Slug must be lowercase letters, numbers and single hyphens")
  .max(60);

export const CreateTagSchema = z.object({
  slug: slugSchema.openapi({ example: "family-friendly" }),
  label: z.string().trim().min(1).max(40).openapi({ example: "Family Friendly" }),
  kind: z.enum(["VENDOR", "PLATFORM"]).openapi({
    description: "VENDOR tags can be picked by vendors; PLATFORM badges are admin-only.",
    example: "VENDOR",
  }),
  vendorAssignable: z.boolean().optional().openapi({
    description: "Ignored (always false) for PLATFORM badges. Defaults to true for VENDOR tags.",
  }),
  sortOrder: z.number().int().min(0).max(1000).optional().openapi({ example: 10 }),
});

export const UpdateTagSchema = z.object({
  label: z.string().trim().min(1).max(40).optional(),
  vendorAssignable: z.boolean().optional(),
  isActive: z.boolean().optional().openapi({
    description: "Inactive tags disappear from lists and responses but stay on packages.",
  }),
  sortOrder: z.number().int().min(0).max(1000).optional(),
});

export const TagListQuerySchema = TableQuerySchema.extend({
  kind: z.enum(["VENDOR", "PLATFORM"]).optional(),
  assignable: z
    .enum(["true", "false"])
    .transform((v) => v === "true")
    .optional()
    .openapi({ description: "true = only tags vendors may pick", example: "true" }),
});

export const TagIdParamSchema = z.object({
  id: z.string().min(1).openapi({ param: { name: "id", in: "path" } }),
});

export const PackageIdParamSchema = z.object({
  packageId: z.string().min(1).openapi({ param: { name: "packageId", in: "path" } }),
});

export const SetPackageTagsSchema = z.object({
  tags: z.array(slugSchema).max(10, "At most 10 tags").openapi({
    description: "Full list of tag slugs; replaces the current ones of this kind.",
    example: ["camping", "snow"],
  }),
});
