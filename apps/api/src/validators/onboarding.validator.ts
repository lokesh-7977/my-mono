import { z } from "@hono/zod-openapi";
import { DocumentType } from "@mono/database";
import { LanguageCodeSchema } from "./language.validator.js";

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

  locationId: z.string().trim().min(1).optional().openapi({
    description: "Home region from /api/location (a state, district or town). state, city and country are derived from it.",
    example: "STATE:5",
  }),

  city: z.string().min(1).optional().openapi({
    example: "Jaipur",
  }),

  state: z.string().min(1).optional().openapi({
    example: "Rajasthan",
  }),

  country: z.string().min(1).optional().openapi({
    example: "India",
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
    description: "A confirmed AVATAR upload of the caller (or the current avatar unchanged).",
    example: "https://example.com/profile.jpg",
  }),
}).superRefine((data, ctx) => {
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

  regionsWorkedIn: z
    .array(z.string())
    .min(1)
    .openapi({
      example: [
        "Uttarakhand",
        "Himachal Pradesh",
        "Kashmir",
      ],
    }),
});

export const CreateUserExperienceSchema = z.object({
  description: z.string().trim().min(1).max(2500).openapi({
    example:
      "Led Hampta Pass trek with a group of 20 trekkers.",
  }),

  imageUrls: z
    .array(z.string().url())
    .min(1)
    .max(3)
    .openapi({
      description: "Up to 3 confirmed EXPERIENCE_PROOF uploads of the caller.",
      example: [
        "https://example.com/experience1.jpg",
        "https://example.com/experience2.jpg",
      ],
    }),
});

export const CreateUserCertificationSchema = z.object({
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

  // Optional until the client decides whether to collect it (Aadhaar/PAN
  // numbers are sensitive): onboarding-profile-checklist.md §6.
  certificateNumber: z.string().min(1).optional().openapi({
    example: "NIM-BMC-2025-001",
  }),

  certificateUrl: z.string().url().openapi({
    description: "A confirmed CERTIFICATE upload of the caller.",
    example: "https://example.com/certificate.pdf",
  }),

  issuedAt: z.string().datetime().openapi({
    example: "2025-01-01T00:00:00.000Z",
  }),

  expiresAt: z.string().datetime().optional().openapi({
    example: "2030-01-01T00:00:00.000Z",
  }),
});

export const UpdateUserExperienceSchema = CreateUserExperienceSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  "Send description and/or imageUrls",
);

export const UpdateUserCertificationSchema = CreateUserCertificationSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  "Send at least one field",
);

export const OnboardingItemIdParamSchema = z.object({
  id: z.string().min(1).openapi({ param: { name: "id", in: "path" } }),
});
