import { z } from "@hono/zod-openapi";

/** Send Enquiry form (package-enquiry-checklist.md). */
export const CreatePackageEnquirySchema = z.object({
  firstName: z.string().trim().min(1, "First name is required").max(80).openapi({
    example: "Asha",
  }),

  email: z.string().trim().email("Enter a valid email address").max(200).openapi({
    example: "asha@example.com",
  }),

  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9\s-]{7,20}$/, "Enter a valid phone number")
    .openapi({ example: "+91 90000 00001" }),

  message: z.string().trim().max(2000, "Message must be at most 2000 characters").optional().openapi({
    example: "Is the January batch open for a group of 4?",
  }),

  preferredDate: z.string().date("Preferred date must be YYYY-MM-DD").optional().openapi({
    description: "Optional, free choice; not tied to a schedule.",
    example: "2027-01-10",
  }),

  groupSize: z.number().int().min(1).max(50).optional().openapi({
    example: 4,
  }),
});

export const PackageEnquiryParamSchema = z.object({
  packageId: z
    .string()
    .min(1, "Package ID is required")
    .openapi({
      param: { name: "packageId", in: "path" },
      example: "01a0f163-73b4-7490-b67f-5482c74b94f3",
    }),
});
