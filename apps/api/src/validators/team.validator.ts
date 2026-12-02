import { z } from "@hono/zod-openapi";

export const CreateTeamSchema = z.object({
  name: z
    .string()
    .min(2, "Team name must be at least 2 characters")
    .max(100, "Team name must not exceed 100 characters")
    .openapi({
      example: "Himalayan Ascents",
    }),

  description: z
    .string()
    .max(1000, "Description must not exceed 1000 characters")
    .optional()
    .openapi({
      example: "A team of experienced trekking professionals.",
    }),

  logoUrl: z
    .string()
    .url("Invalid logo URL")
    .optional()
    .openapi({
      example: "https://example.com/team-logo.jpg",
    }),

  city: z
    .string()
    .optional()
    .openapi({
      example: "Dehradun",
    }),

  state: z
    .string()
    .optional()
    .openapi({
      example: "Uttarakhand",
    }),

  country: z
    .string()
    .optional()
    .openapi({
      example: "India",
    }),
});


export const SearchTeamVendorQuerySchema = z.object({
  q: z
    .string()
    .trim()
    .min(2, "Search query must be at least 2 characters")
    .openapi({
      example: "ayaan",
      description: "Search by vendor email or name",
    }),
});

export const InviteTeamVendorSchema = z.object({
  invitedUserId: z
    .string()
    .min(1, "Vendor user ID is required")
    .openapi({
      example: "019abc123vendor",
    }),
});

export const InviteVendorOnboardingSchema = z.object({
  email: z
    .string()
    .email("Invalid email address")
    .openapi({
      example: "someone@gmail.com",
    }),
});


export const TeamInvitationParamSchema = z.object({
  invitationId: z
    .string()
    .min(1, "Invitation ID is required")
    .openapi({
      example: "01a0c342-08b0-74c6-985d-3c384a5a17a8",
    }),
});

export const TeamIdParamSchema = z.object({
  teamId: z
    .string()
    .min(1, "Team ID is required")
    .openapi({
      example: "01a0c342-08b0-74c6-985d-3c384a5a17a8",
    }),
});

export const UpdateTeamSchema = z.object({
  name: z
    .string()
    .min(2, "Team name must be at least 2 characters")
    .max(100, "Team name must be at most 100 characters")
    .optional()
    .openapi({
      example: "Himalayan Explorers",
    }),

  description: z
    .string()
    .max(1000, "Description must be at most 1000 characters")
    .optional()
    .openapi({
      example: "Small-group treks across Uttarakhand.",
    }),

  contactEmail: z
    .string()
    .email("Invalid contact email")
    .optional()
    .openapi({
      example: "hello@himalayanexplorers.in",
    }),

  contactPhone: z
    .string()
    .regex(/^\+?[0-9\s-]{7,20}$/, "Invalid contact phone")
    .optional()
    .openapi({
      example: "+91 98765 43210",
    }),

  websiteUrl: z
    .string()
    .url("Invalid website URL")
    .optional()
    .openapi({
      example: "https://himalayanexplorers.in",
    }),

  locationId: z
    .string()
    .min(1, "Location ID is required")
    .optional()
    .openapi({
      example: "ULB:252220",
    }),
});


export const TeamDashboardParamsSchema = z.object({
  teamId: z
    .string()
    .min(1, "Team ID is required")
    .openapi({
      example: "01a0c26b-3311-71ee-a28b-993a58ba431c",
    }),
});

export const TeamBookingsQuerySchema = z.object({
  page: z.coerce
    .number()
    .int()
    .min(1)
    .default(1)
    .openapi({ example: 1 }),

  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(100)
    .default(20)
    .openapi({ example: 20 }),

  status: z
    .enum(["PENDING", "CONFIRMED", "CANCELLED", "COMPLETED"])
    .optional()
    .openapi({ example: "CONFIRMED" }),

  dateFrom: z
    .string()
    .datetime({ offset: true })
    .or(z.string().date())
    .optional()
    .openapi({ example: "2026-12-01" }),

  dateTo: z
    .string()
    .datetime({ offset: true })
    .or(z.string().date())
    .optional()
    .openapi({ example: "2026-12-31" }),
});