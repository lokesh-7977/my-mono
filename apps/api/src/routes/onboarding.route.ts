import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import {
  UpdateOnboardingProfileSchema,
  CreateVendorProfileSchema,
  UpdateVendorEligibilitySchema,
  UpdateVendorExpertiseSchema,
  CreateUserExperienceSchema,
  CreateUserCertificationSchema,
  UpdateVendorRoleSchema,
  UpdateUserExperienceSchema,
  UpdateUserCertificationSchema,
  OnboardingItemIdParamSchema,
} from "../validators/onboarding.validator.js";
import {
  updateOnboardingProfile,
  createVendorProfile,
  updateVendorEligibility,
  updateVendorExpertise,
  createUserExperience,
  createUserCertification,
  submitVendorProfile,
  getOnboardingProfile,
  getVendorProfile,
  updateVendorRole,
  listUserExperiences,
  updateUserExperience,
  deleteUserExperience,
  listUserCertifications,
  updateUserCertification,
  deleteUserCertification,
} from "../controllers/onboarding.controller.js";
import { authMiddleware } from "../middlewares/auth.middleware.js";

export const onboardingRoutes = new OpenAPIHono();

const ErrorSchema = z
  .object({
    success: z.boolean().openapi({ example: false }),
    message: z.string().openapi({ example: "Error message" }),
  })
  .openapi("ErrorResponse");

const SuccessSchema = z
  .object({
    success: z.boolean().openapi({ example: true }),
    message: z.string().openapi({ example: "Success message" }),
    data: z.any().optional(),
  })
  .openapi("SuccessResponse");

onboardingRoutes.openapi(
  createRoute({
    method: "patch",
    path: "/profile",
    tags: ["Onboarding"],
    summary: "Update onboarding profile",
    security: [
      {
        bearerAuth: [],
      },
    ],
    request: {
      body: {
        content: {
          "application/json": {
            schema: UpdateOnboardingProfileSchema,
          },
        },
      },
    },
    responses: {
      200: {
        content: {
          "application/json": {
            schema: SuccessSchema,
          },
        },
        description: "Onboarding profile updated successfully",
      },
      400: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Invalid request body",
      },
      401: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Unauthorized",
      },
      404: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "User not found",
      },
      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Failed to update onboarding profile",
      },
    },
    middleware: [authMiddleware],
  }),
  updateOnboardingProfile as any,
);

onboardingRoutes.openapi(
  createRoute({
    method: "post",
    path: "/vendor-profile",
    tags: ["Onboarding"],
    summary: "Create vendor profile",
    security: [
      {
        bearerAuth: [],
      },
    ],
    request: {
      body: {
        content: {
          "application/json": {
            schema: CreateVendorProfileSchema,
          },
        },
      },
    },
    responses: {
      201: {
        content: {
          "application/json": {
            schema: SuccessSchema,
          },
        },
        description: "Vendor profile created successfully",
      },
      400: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Invalid request body",
      },
      401: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Unauthorized",
      },
      409: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Vendor profile already exists",
      },
      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Failed to create vendor profile",
      },
    },
    middleware: [authMiddleware],
  }),
  createVendorProfile as any,
);

onboardingRoutes.openapi(
  createRoute({
    method: "patch",
    path: "/vendor-profile/eligibility",
    tags: ["Onboarding"],
    summary: "Update vendor eligibility",
    description: "Allowed while the vendor profile is DRAFT or REJECTED; 409 once onboarding is submitted (PENDING) or APPROVED.",
    security: [
      {
        bearerAuth: [],
      },
    ],
    request: {
      body: {
        content: {
          "application/json": {
            schema: UpdateVendorEligibilitySchema,
          },
        },
      },
    },
    responses: {
      200: {
        content: {
          "application/json": {
            schema: SuccessSchema,
          },
        },
        description: "Vendor eligibility updated successfully",
      },
      400: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Invalid request body",
      },
      401: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Unauthorized",
      },
      404: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Vendor profile not found",
      },
      409: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Eligibility locked after submitting onboarding",
      },
      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Failed to update vendor eligibility",
      },
    },
    middleware: [authMiddleware],
  }),
  updateVendorEligibility as any,
);

onboardingRoutes.openapi(
  createRoute({
    method: "patch",
    path: "/vendor-profile/expertise",
    tags: ["Onboarding"],
    summary: "Update vendor expertise",
    description: "Allowed while the vendor profile is DRAFT or REJECTED; 409 once submitted. Send regionIds (location ids from /api/location; unknown ids are a 400). regionsWorkedIn (state names) is still accepted during the transition. The response includes regions: [{ id, name, type }].",
    security: [
      {
        bearerAuth: [],
      },
    ],
    request: {
      body: {
        content: {
          "application/json": {
            schema: UpdateVendorExpertiseSchema,
          },
        },
      },
    },
    responses: {
      200: {
        content: {
          "application/json": {
            schema: SuccessSchema,
          },
        },
        description: "Vendor expertise updated successfully",
      },
      400: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Invalid request body",
      },
      401: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Unauthorized",
      },
      404: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Vendor profile not found",
      },
      409: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Expertise locked after submitting onboarding",
      },
      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Failed to update vendor expertise",
      },
    },
    middleware: [authMiddleware],
  }),
  updateVendorExpertise as any,
);

onboardingRoutes.openapi(
  createRoute({
    method: "post",
    path: "/experiences",
    tags: ["Onboarding"],
    summary: "Add user experience",
    description: "Allowed while the vendor profile is DRAFT or REJECTED. Send images as imageMediaIds (confirmed EXPERIENCE_PROOF uploads); imageUrls is still accepted.",
    security: [
      {
        bearerAuth: [],
      },
    ],
    request: {
      body: {
        content: {
          "application/json": {
            schema: CreateUserExperienceSchema,
          },
        },
      },
    },
    responses: {
      201: {
        content: {
          "application/json": {
            schema: SuccessSchema,
          },
        },
        description: "Experience added successfully",
      },
      400: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Invalid request body",
      },
      401: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Unauthorized",
      },
      404: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Vendor profile not found",
      },
      409: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Experiences locked after submitting onboarding",
      },
      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Failed to add experience",
      },
    },
    middleware: [authMiddleware],
  }),
  createUserExperience as any,
);

onboardingRoutes.openapi(
  createRoute({
    method: "post",
    path: "/certifications",
    tags: ["Onboarding"],
    summary: "Add vendor certification",
    description: "Allowed while the vendor profile is DRAFT or REJECTED. Send the file as certificateMediaId (a confirmed CERTIFICATE upload); certificateUrl is still accepted. Send issueYear, or issuedAt for a full date.",
    security: [
      {
        bearerAuth: [],
      },
    ],
    request: {
      body: {
        content: {
          "application/json": {
            schema: CreateUserCertificationSchema,
          },
        },
      },
    },
    responses: {
      201: {
        content: {
          "application/json": {
            schema: SuccessSchema,
          },
        },
        description: "Certification added successfully",
      },
      400: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Invalid request body",
      },
      401: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Unauthorized",
      },
      404: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Vendor profile not found",
      },
      409: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Documents locked after submitting onboarding",
      },
      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Failed to add certification",
      },
    },
    middleware: [authMiddleware],
  }),
  createUserCertification as any,
);

onboardingRoutes.openapi(
  createRoute({
    method: "post",
    path: "/submit",
    tags: ["Onboarding"],
    summary: "Submit vendor profile for admin review",
    security: [
      {
        bearerAuth: [],
      },
    ],
    responses: {
      200: {
        content: {
          "application/json": {
            schema: SuccessSchema,
          },
        },
        description: "Vendor profile submitted successfully",
      },
      400: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Vendor profile already submitted or approved",
      },
      401: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Unauthorized",
      },
      404: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Vendor profile not found",
      },
      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Failed to submit vendor profile",
      },
    },
    middleware: [authMiddleware],
  }),
  submitVendorProfile as any,
);

// --- Read-back and edit endpoints (onboarding-profile-checklist.md §3-§6) ---

const json = (schema: typeof ErrorSchema | typeof SuccessSchema) => ({
  content: { "application/json": { schema } },
});

const commonErrors = {
  401: { ...json(ErrorSchema), description: "Unauthorized" },
  500: { ...json(ErrorSchema), description: "Internal server error" },
};

const jsonBody = (schema: z.ZodType) => ({
  body: { required: true, content: { "application/json": { schema } } },
});

onboardingRoutes.openapi(
  createRoute({
    method: "get",
    path: "/profile",
    tags: ["Onboarding"],
    summary: "Get my onboarding profile",
    description: "Same shape as the PATCH response: firstName and lastName as stored, read-only email, both addresses, the stored location with its chain, and languages as { code, name }.",
    security: [{ bearerAuth: [] }],
    responses: {
      200: { ...json(SuccessSchema), description: "Onboarding profile fetched successfully" },
      404: { ...json(ErrorSchema), description: "User not found" },
      ...commonErrors,
    },
    middleware: [authMiddleware],
  }),
  getOnboardingProfile as any,
);

onboardingRoutes.openapi(
  createRoute({
    method: "get",
    path: "/vendor-profile",
    tags: ["Onboarding"],
    summary: "Get my vendor profile",
    description: "Role, expertise, eligibility and verificationStatus.",
    security: [{ bearerAuth: [] }],
    responses: {
      200: { ...json(SuccessSchema), description: "Vendor profile fetched successfully" },
      404: { ...json(ErrorSchema), description: "Vendor profile not found" },
      ...commonErrors,
    },
    middleware: [authMiddleware],
  }),
  getVendorProfile as any,
);

onboardingRoutes.openapi(
  createRoute({
    method: "patch",
    path: "/vendor-profile",
    tags: ["Onboarding"],
    summary: "Change my vendor role",
    description: "Allowed while the vendor profile is DRAFT or REJECTED; 409 once onboarding is submitted (PENDING) or APPROVED.",
    security: [{ bearerAuth: [] }],
    request: jsonBody(UpdateVendorRoleSchema),
    responses: {
      200: { ...json(SuccessSchema), description: "Vendor role updated successfully" },
      400: { ...json(ErrorSchema), description: "Invalid request body" },
      404: { ...json(ErrorSchema), description: "Vendor profile not found" },
      409: { ...json(ErrorSchema), description: "Role locked after submitting onboarding" },
      ...commonErrors,
    },
    middleware: [authMiddleware],
  }),
  updateVendorRole as any,
);

onboardingRoutes.openapi(
  createRoute({
    method: "get",
    path: "/experiences",
    tags: ["Onboarding"],
    summary: "List my experiences (newest first)",
    security: [{ bearerAuth: [] }],
    responses: {
      200: { ...json(SuccessSchema), description: "Experiences fetched successfully" },
      ...commonErrors,
    },
    middleware: [authMiddleware],
  }),
  listUserExperiences as any,
);

onboardingRoutes.openapi(
  createRoute({
    method: "patch",
    path: "/experiences/{id}",
    tags: ["Onboarding"],
    summary: "Edit my experience",
    description: "Owner only, while the vendor profile is DRAFT or REJECTED and the experience is unverified (PENDING).",
    security: [{ bearerAuth: [] }],
    request: { params: OnboardingItemIdParamSchema, ...jsonBody(UpdateUserExperienceSchema) },
    responses: {
      200: { ...json(SuccessSchema), description: "Experience updated successfully" },
      400: { ...json(ErrorSchema), description: "Invalid request body or image" },
      404: { ...json(ErrorSchema), description: "Experience not found" },
      409: { ...json(ErrorSchema), description: "Experience already reviewed, or onboarding submitted" },
      ...commonErrors,
    },
    middleware: [authMiddleware],
  }),
  updateUserExperience as any,
);

onboardingRoutes.openapi(
  createRoute({
    method: "delete",
    path: "/experiences/{id}",
    tags: ["Onboarding"],
    summary: "Delete my experience",
    description: "Owner only, while the vendor profile is DRAFT or REJECTED and the experience is unverified (PENDING).",
    security: [{ bearerAuth: [] }],
    request: { params: OnboardingItemIdParamSchema },
    responses: {
      200: { ...json(SuccessSchema), description: "Experience deleted successfully" },
      404: { ...json(ErrorSchema), description: "Experience not found" },
      409: { ...json(ErrorSchema), description: "Experience already reviewed, or onboarding submitted" },
      ...commonErrors,
    },
    middleware: [authMiddleware],
  }),
  deleteUserExperience as any,
);

onboardingRoutes.openapi(
  createRoute({
    method: "get",
    path: "/certifications",
    tags: ["Onboarding"],
    summary: "List my onboarding documents",
    security: [{ bearerAuth: [] }],
    responses: {
      200: { ...json(SuccessSchema), description: "Documents fetched successfully" },
      ...commonErrors,
    },
    middleware: [authMiddleware],
  }),
  listUserCertifications as any,
);

onboardingRoutes.openapi(
  createRoute({
    method: "patch",
    path: "/certifications/{id}",
    tags: ["Onboarding"],
    summary: "Edit my onboarding document",
    description: "Owner only, while the vendor profile is DRAFT or REJECTED. An edited document goes back to PENDING review.",
    security: [{ bearerAuth: [] }],
    request: { params: OnboardingItemIdParamSchema, ...jsonBody(UpdateUserCertificationSchema) },
    responses: {
      200: { ...json(SuccessSchema), description: "Document updated successfully" },
      400: { ...json(ErrorSchema), description: "Invalid request body or file" },
      404: { ...json(ErrorSchema), description: "Document or vendor profile not found" },
      409: { ...json(ErrorSchema), description: "Documents locked after submitting onboarding" },
      ...commonErrors,
    },
    middleware: [authMiddleware],
  }),
  updateUserCertification as any,
);

onboardingRoutes.openapi(
  createRoute({
    method: "delete",
    path: "/certifications/{id}",
    tags: ["Onboarding"],
    summary: "Delete my onboarding document",
    description: "Owner only, while the vendor profile is DRAFT or REJECTED.",
    security: [{ bearerAuth: [] }],
    request: { params: OnboardingItemIdParamSchema },
    responses: {
      200: { ...json(SuccessSchema), description: "Document deleted successfully" },
      404: { ...json(ErrorSchema), description: "Document or vendor profile not found" },
      409: { ...json(ErrorSchema), description: "Documents locked after submitting onboarding" },
      ...commonErrors,
    },
    middleware: [authMiddleware],
  }),
  deleteUserCertification as any,
);
