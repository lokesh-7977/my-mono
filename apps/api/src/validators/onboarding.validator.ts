import { z } from "@hono/zod-openapi";
import { DocumentType } from "@mono/database";
import { LanguageCodeSchema } from "./language.validator.js";
import { MediaIdSchema, bothSent } from "./upload.validator.js";

export const UpdateOnboardingProfileSchema = z.object({
  firstName: z.string().min(1).openapi({
    example: "Ayaan",
  }),

  lastName: z.string().min(1).openapi({
    example: "Ahmed Abbasi",
  }),

  phone: z.string().min(10).optional().openapi({
    example: "9876543210",
  }),

  address: z.string().trim().min(1).max(500).optional().openapi({
    description: "Current address.",
    example: "Malviya Nagar",
  }),

  permanentSameAsCurrent: z.boolean().optional().openapi({
    description: "true: permanent address is the current one (permanentAddress is ignored and cleared). false: permanentAddress is required.",
    example: false,
  }),

  permanentAddress: z.string().trim().min(1).max(500).optional().openapi({
    example: "12 Civil Lines, Dehradun",
  }),

  // Free-text state / city / country are no longer accepted (ignored if
  // sent): they are derived from locationId so the two cannot disagree.
  locationId: z.string().trim().min(1).optional().openapi({
    description: "Home region from /api/location (a state, district or town). state, city and country are derived from it.",
    example: "STATE:5",
  }),

  pinCode: z.string().min(6).optional().openapi({
    example: "302017",
  }),

  bio: z.string().max(1000).optional().openapi({
    example: "Trek leader from Jaipur with 5 years in the Himalayas.",
  }),

  languages: z.array(LanguageCodeSchema).min(1).max(20).optional().openapi({
    description: "Codes of active languages from GET /api/language.",
    example: ["hi", "en"],
  }),

  avatarUrl: z.string().url().optional().openapi({
    description: "Deprecated: send avatarMediaId. A confirmed AVATAR upload of the caller (or the current avatar unchanged).",
    example: "https://example.com/profile.jpg",
  }),

  avatarMediaId: MediaIdSchema.optional().openapi({
    description: "Media id of a confirmed AVATAR upload of the caller. Use instead of avatarUrl.",
  }),
}).superRefine((data, ctx) => {
  if (bothSent(data.avatarUrl, data.avatarMediaId)) {
    ctx.addIssue({ code: "custom", path: ["avatarMediaId"], message: "Send avatarMediaId or avatarUrl, not both" });
  }

  if (data.permanentSameAsCurrent === false && !data.permanentAddress) {
    ctx.addIssue({
      code: "custom",
      path: ["permanentAddress"],
      message: "Permanent address is required unless it is the same as the current address",
    });
  }
});

export const CreateVendorProfileSchema = z.object({
  vendorType: z
    .enum([
      "TREK_LEADER",
      "LOCAL_TRAIL_GUIDE",
      "MOUNTAINEER",
      "EXPERIENCE_ORGANIZER",
      "ACTIVITY_HOST",
      "CAMP_OPERATOR",
    ])
    .openapi({
      example: "TREK_LEADER",
    }),

  experienceYears: z.number().int().min(0).optional().openapi({
    description: "Optional; the Experience step sets it through PATCH /vendor-profile/expertise.",
    example: 5,
  }),

  companyName: z.string().min(1).max(200).optional().openapi({
    example: "Himalayan Trails Pvt Ltd",
  }),

  website: z.string().url().optional().openapi({
    example: "https://himalayantrails.in",
  }),

  bio: z.string().max(1000).optional().openapi({
    example: "Small-group treks across Uttarakhand.",
  }),
});

export const UpdateVendorRoleSchema = z.object({
  vendorType: CreateVendorProfileSchema.shape.vendorType,
});

export const UpdateVendorEligibilitySchema = z.object({
  isAgeEligible: z.boolean().openapi({
    example: true,
  }),
  hasRequiredExperience: z.boolean().openapi({
    example: true,
  }),
  hasFirstAidCertification: z.boolean().openapi({
    example: true,
  }),
  hasSmartphoneAndWhatsApp: z.boolean().openapi({
    example: true,
  }),
  agreesToInsuranceTerms: z.boolean().openapi({
    example: true,
  }),
  agreesToSafetyStandards: z.boolean().openapi({
    example: true,
  }),
});

export const UpdateVendorExpertiseSchema = z.object({
  experienceYears: z
    .number()
    .int()
    .min(0)
    .openapi({
      example: 5,
    }),

  treksLed: z
    .number()
    .int()
    .min(0)
    .openapi({
      example: 20,
    }),

  regionIds: z
    .array(z.string().trim().min(1))
    .min(1)
    .max(50)
    .optional()
    .openapi({
      description: "Location ids from /api/location (states for now). Replaces regionsWorkedIn.",
      example: ["STATE:5", "STATE:2"],
    }),

  regionsWorkedIn: z
    .array(z.string().trim().min(1))
    .min(1)
    .max(50)
    .optional()
    .openapi({
      description: "Deprecated: send regionIds. State names, matched to state locations.",
      example: ["Uttarakhand", "Himachal Pradesh"],
    }),
}).superRefine((data, ctx) => {
  if (!data.regionIds && !data.regionsWorkedIn) {
    ctx.addIssue({ code: "custom", path: ["regionIds"], message: "Send regionIds" });
  }

  if (bothSent(data.regionIds, data.regionsWorkedIn)) {
    ctx.addIssue({ code: "custom", path: ["regionsWorkedIn"], message: "Send regionIds or regionsWorkedIn, not both" });
  }
});

const UserExperienceFields = z.object({
  description: z.string().trim().min(1).max(2500).openapi({
    example:
      "Led Hampta Pass trek with a group of 20 trekkers.",
  }),

  imageUrls: z
    .array(z.string().url())
    .min(1)
    .max(3)
    .optional()
    .openapi({
      description: "Deprecated: send imageMediaIds. Up to 3 confirmed EXPERIENCE_PROOF uploads of the caller.",
      example: [
        "https://example.com/experience1.jpg",
        "https://example.com/experience2.jpg",
      ],
    }),

  imageMediaIds: z
    .array(MediaIdSchema)
    .min(1)
    .max(3)
    .optional()
    .openapi({
      description: "Media ids of up to 3 confirmed EXPERIENCE_PROOF uploads of the caller. Use instead of imageUrls.",
    }),
});

const experienceImagesOnce = (data: { imageUrls?: unknown; imageMediaIds?: unknown }, ctx: z.RefinementCtx) => {
  if (bothSent(data.imageUrls, data.imageMediaIds)) {
    ctx.addIssue({ code: "custom", path: ["imageMediaIds"], message: "Send imageMediaIds or imageUrls, not both" });
  }
};

export const CreateUserExperienceSchema = UserExperienceFields.superRefine((data, ctx) => {
  experienceImagesOnce(data, ctx);

  if (!data.imageUrls && !data.imageMediaIds) {
    ctx.addIssue({ code: "custom", path: ["imageMediaIds"], message: "Send 1 to 3 images" });
  }
});

const CURRENT_YEAR = new Date().getUTCFullYear();

const UserCertificationFields = z.object({
  documentType: z.enum(DocumentType).openapi({
    description: "Keys of the admin certificate.config.ts.",
    example: "PROFESSIONAL_CERTIFICATION",
  }),

  title: z.string().min(1).openapi({
    example: "Basic Mountaineering Certificate",
  }),

  issuingOrganization: z.string().min(1).openapi({
    example: "Nehru Institute of Mountaineering",
  }),

  // Optional and not collected by the form: Aadhaar/PAN numbers are sensitive,
  // so staff verify from the uploaded file (onboarding-profile-checklist.md §3).
  certificateNumber: z.string().min(1).optional().openapi({
    example: "NIM-BMC-2025-001",
  }),

  certificateUrl: z.string().url().optional().openapi({
    description: "Deprecated: send certificateMediaId. A confirmed CERTIFICATE upload of the caller.",
    example: "https://example.com/certificate.pdf",
  }),

  certificateMediaId: MediaIdSchema.optional().openapi({
    description: "Media id of a confirmed CERTIFICATE upload of the caller. Use instead of certificateUrl.",
  }),

  issuedAt: z.string().datetime().optional().openapi({
    description: "Full issue date. Send this or issueYear.",
    example: "2025-01-01T00:00:00.000Z",
  }),

  issueYear: z.number().int().min(1950).max(CURRENT_YEAR).optional().openapi({
    description: "Year of issue, when the form only asks for the year. Stored as issuedAt = 1 January of that year (UTC).",
    example: 2025,
  }),

  expiresAt: z.string().datetime().optional().openapi({
    example: "2030-01-01T00:00:00.000Z",
  }),
});

const certificationOnce = (
  data: { certificateUrl?: unknown; certificateMediaId?: unknown; issuedAt?: unknown; issueYear?: unknown },
  ctx: z.RefinementCtx,
) => {
  if (bothSent(data.certificateUrl, data.certificateMediaId)) {
    ctx.addIssue({ code: "custom", path: ["certificateMediaId"], message: "Send certificateMediaId or certificateUrl, not both" });
  }

  if (bothSent(data.issuedAt, data.issueYear)) {
    ctx.addIssue({ code: "custom", path: ["issueYear"], message: "Send issueYear or issuedAt, not both" });
  }
};

export const CreateUserCertificationSchema = UserCertificationFields.superRefine((data, ctx) => {
  certificationOnce(data, ctx);

  if (!data.certificateUrl && !data.certificateMediaId) {
    ctx.addIssue({ code: "custom", path: ["certificateMediaId"], message: "Send the uploaded document" });
  }

  if (!data.issuedAt && data.issueYear === undefined) {
    ctx.addIssue({ code: "custom", path: ["issueYear"], message: "Send the year of issue" });
  }
});

export const UpdateUserExperienceSchema = UserExperienceFields.partial().superRefine((data, ctx) => {
  experienceImagesOnce(data, ctx);

  if (Object.keys(data).length === 0) {
    ctx.addIssue({ code: "custom", message: "Send description and/or images" });
  }
});

export const UpdateUserCertificationSchema = UserCertificationFields.partial().superRefine((data, ctx) => {
  certificationOnce(data, ctx);

  if (Object.keys(data).length === 0) {
    ctx.addIssue({ code: "custom", message: "Send at least one field" });
  }
});

export const OnboardingItemIdParamSchema = z.object({
  id: z.string().min(1).openapi({ param: { name: "id", in: "path" } }),
});
