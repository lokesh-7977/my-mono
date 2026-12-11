import { z } from "@hono/zod-openapi";

import { LocationType } from "@mono/database";
import { pageQuery } from "../utils/cursor-page.js";

const types = z.enum(LocationType);
export const SearchLocationQuerySchema = pageQuery(z.string().min(1)).extend({
  type: z.string().transform((input) => input.split(",").map((part) => part.trim()))
    .pipe(z.array(types)).optional().openapi({ description: "Comma-separated location types" }),
  parentId: z.string().trim().min(1).optional(),
  withinId: z.string().trim().min(1).optional(),
});
export type LocationSearch = z.infer<typeof SearchLocationQuerySchema>;

export const LocationIdParamSchema = z.object({
  id: z
    .string()
    .min(1)
    .openapi({
      example: "ULB:252220",
    }),
});

// --- Location pages (apps/docs/checklists/location) -------------------------

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const LocationSlugParamSchema = z.object({
  slug: z
    .string()
    .min(1, "Location slug is required")
    .openapi({
      param: { name: "slug", in: "path" },
      example: "himachal-pradesh",
    }),
});

const LocationHighlightSchema = z.object({
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().min(1).max(1000),
});

const LocationGeneralInfoSchema = z.object({
  label: z.string().trim().min(1).max(60),
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().min(1).max(1000),
});

/** All fields optional; send null to clear a text field. */
export const UpdateLocationContentSchema = z.object({
  name: z.string().trim().min(1).max(200).optional().openapi({ description: "Display name used in location breadcrumbs" }),
  slug: z
    .string()
    .trim()
    .regex(SLUG_REGEX, "Slug must be lowercase letters, numbers and single hyphens")
    .max(120)
    .optional()
    .openapi({ example: "himachal-pradesh" }),

  tagline: z.string().trim().max(200).nullable().optional().openapi({
    example: "Treks, hidden villages and travel guides across Himachal Pradesh",
  }),

  heroImageUrl: z.string().url("Invalid hero image URL").nullable().optional().openapi({
    example: "https://images.scoutripper.com/locations/himachal-pradesh.jpg",
  }),

  heroImageMediaId: z.string().trim().min(1).optional().openapi({
    description: "Media id of a confirmed TREK_COVER (or TREK_GALLERY) upload by staff (admin-access-checklist.md §8). Used instead of heroImageUrl when sent.",
  }),

  overview: z.string().trim().max(10000).nullable().optional().openapi({
    description: "Plain text. Separate paragraphs with a blank line.",
    example: "Himachal Pradesh sits in the western Himalaya...\n\nBest months are May to October.",
  }),

  backdropTitle: z.string().trim().max(200).nullable().optional().openapi({
    example: "A land shaped by rivers and passes",
  }),

  backdrop: z.string().trim().max(10000).nullable().optional().openapi({
    description: "Plain text. Separate paragraphs with a blank line.",
  }),

  highlights: z.array(LocationHighlightSchema).max(20).optional().openapi({
    example: [{ title: "High passes", description: "Hampta, Pin Parvati and Bhaba." }],
  }),

  generalInfo: z.array(LocationGeneralInfoSchema).max(20).optional().openapi({
    example: [{ label: "Best time", title: "May – October", description: "Snow closes most passes in winter." }],
  }),

  latitude: z.number().min(-90).max(90).nullable().optional().openapi({ example: 31.1048 }),

  longitude: z.number().min(-180).max(180).nullable().optional().openapi({ example: 77.1734 }),
});
