import { z } from "@hono/zod-openapi";
import { isWholePaise } from "../utils/money.js";
import { DUPLICATE_DAY_MESSAGE, hasUniqueDayNumbers } from "../utils/day-numbers.js";
import {Difficulty, PackageStatus} from "@mono/database";

const RupeeAmountSchema = z
  .number()
  .positive()
  .refine(isWholePaise, "Use at most 2 decimal places");

export const CreatePackageSchema = z.object({
  masterTrekId: z
    .string()
    .min(1, "Master Trek ID is required")
    .openapi({
      example: "550e8400-e29b-41d4-a716-446655440000",
    }),
  teamId: z
    .string()
    .min(1, "Team ID cannot be empty")
    .optional()
    .openapi({
      example: "01a0c342-08b0-74c6-985d-3c384a5a17a8",
    }),
});

export const UpdatePackageBasicsSchema = z.object({
  ascentDistanceKm: z.number().min(0).max(100).nullable().optional().openapi({
    description: "Ascent card distance in km (prefilled from the route).",
    example: 6.5,
  }),

  ascentTime: z.string().trim().max(40).nullable().optional().openapi({
    example: "5 - 6 hours",
  }),

  descentDistanceKm: z.number().min(0).max(100).nullable().optional().openapi({
    example: 4,
  }),

  descentTime: z.string().trim().max(40).nullable().optional().openapi({
    example: "3 hours",
  }),

  title: z
    .string()
    .min(1, "Title cannot be empty")
    .optional()
    .openapi({
      example: "Kedarkantha Winter Trek",
    }),

  description: z
    .string()
    .optional()
    .openapi({
      example: "A scenic winter trek through the Himalayas.",
    }),

  locationId: z
    .string()
    .min(1, "Location ID cannot be empty")
    .optional()
    .openapi({
      example: "STATE:5",
    }),

  difficulty: z
  .nativeEnum(Difficulty)
  .optional()
  .openapi({
    example: "MODERATE",
  }),

  durationDays: z
    .coerce
    .number()
    .int()
    .positive()
    .optional()
    .openapi({
      example: 6,
    }),

  distanceKm: z
    .coerce
    .number()
    .positive()
    .optional()
    .openapi({
      example: 20,
    }),

  galleryImages: z
    .array(z.string().url())
    .optional()
    .openapi({
      example: [
        "https://example.com/kedarkantha-1.jpg",
        "https://example.com/kedarkantha-2.jpg",
      ],
    }),
});


export const GetPackageItineraryParamsSchema = z.object({
  id: z
    .string()
    .min(1, "Package ID is required")
    .openapi({
      example: "019c1234-5678-7abc-9def-123456789abc",
    }),
});

export const PackageItineraryDaySchema = z.object({
  dayNumber: z
    .number()
    .int()
    .positive()
    .openapi({ example: 1 }),

  title: z
    .string()
    .min(1, "Day title is required")
    .openapi({ example: "Sankri to Juda Ka Talab" }),

  description: z
    .string()
    .openapi({
      example: "Trek through dense pine forest to Juda Ka Talab.",
    }),

  startLocation: z
    .string()
    .openapi({ example: "Sankri" }),

  endLocation: z
    .string()
    .openapi({ example: "Juda Ka Talab" }),

  distanceKm: z
    .number()
    .positive()
    .openapi({ example: 4 }),

  duration: z
    .string()
    .openapi({ example: "4 hours" }),

  altitude: z
    .number()
    .positive()
    .openapi({ example: 2780 }),

  imageUrls: z
    .array(z.string().url())
    .openapi({
      example: [
        "https://res.cloudinary.com/demo/image/upload/day-1-1.jpg",
      ],
    }),

  
});


export const GetPackageRoutesParamsSchema = z.object({
  id: z
    .string()
    .min(1, "Package ID is required")
    .openapi({
      example: "01a0b469-20fb-795b-98ca-89e931968a12",
    }),
});


export const CreatePackageItinerarySchema = z.object({
  routeId: z
    .string()
    .min(1, "Route ID is required")
    .openapi({
      example: "01a0b464-0c2e-76f7-943b-15c39886dd68",
    }),

  days: z
    .array(PackageItineraryDaySchema)
    .min(1, "At least one itinerary day is required")
    .refine(hasUniqueDayNumbers, DUPLICATE_DAY_MESSAGE),
});

export const UpdatePackageItineraryDaySchema = z.object({
  dayNumber: z
    .number()
    .int()
    .positive()
    .optional()
    .openapi({ example: 2 }),

  title: z
    .string()
    .min(1, "Day title cannot be empty")
    .optional()
    .openapi({
      example: "Bekaltal to Brahmatal",
    }),

  description: z
    .string()
    .optional()
    .openapi({
      example: "Trek through alpine forests towards Brahmatal.",
    }),

  startLocation: z
    .string()
    .optional()
    .openapi({ example: "Bekaltal" }),

  endLocation: z
    .string()
    .optional()
    .openapi({ example: "Brahmatal" }),

  distanceKm: z
    .number()
    .positive()
    .optional()
    .openapi({ example: 7 }),

  duration: z
    .string()
    .optional()
    .openapi({ example: "5 hours" }),

  altitude: z
    .number()
    .positive()
    .optional()
    .openapi({ example: 3200 }),

  imageUrls: z
    .array(z.string().url())
    .optional()
    .openapi({
      example: [
        "https://res.cloudinary.com/demo/image/upload/day-2.jpg",
      ],
    }),

});


export const DeletePackageItineraryDayParamsSchema = z.object({
  id: z
    .string()
    .min(1, "Package ID is required")
    .openapi({
      example: "01a0b469-20fb-795b-98ca-89e931968a12",
    }),

  dayId: z
    .string()
    .min(1, "Itinerary day ID is required")
    .openapi({
      example: "01a0c123-4567-789a-bcde-123456789abc",
    }),
});


export const AddPackageItineraryDaySchema =
  PackageItineraryDaySchema;


   export const UpdatePackageInclusionsSchema = z.object({
  highlights: z
    .array(z.string().trim().min(1, "Highlight cannot be empty").max(160, "Each highlight must be at most 160 characters"))
    .max(6, "At most 6 highlights")
    .optional()
    .openapi({
      example: ["Sunrise view of Deo Tibba from Balu Ka Ghera", "Camp beside Chandratal lake"],
    }),

  inclusions: z
    .array(z.string().min(1))
    .optional()
    .openapi({
      example: [
        "Accommodation (Tents/Homestays)",
        "All Meals during the trek",
        "Qualified Trek Leader",
      ],
    }),

  exclusions: z
    .array(z.string().min(1))
    .optional()
    .openapi({
      example: [
        "Cab fare to Jobra and from Chattru to Manali is not included",
      ],
    }),

  packingList: z
    .array(z.string().min(1))
    .optional()
    .openapi({
      example: [
        "Trekking shoes",
        "Warm jacket",
        "Water bottle",
      ],
    }),

  fitnessAndExperienceRequirement: z
  .string()
  .optional()
  .openapi({
    example:
      "Participants must be able to jog 5 km in 30 minutes. Previous high-altitude experience is recommended but not mandatory.",
  }),
});

export const CreatePackageScheduleSchema = z.object({
  startDate: z.coerce.date().openapi({
    example: "2026-05-03T00:00:00.000Z",
  }),

  endDate: z.coerce.date().openapi({
    example: "2026-05-08T00:00:00.000Z",
  }),

  bookingStartDate: z.coerce.date().optional().openapi({
    example: "2026-03-01T00:00:00.000Z",
  }),

  bookingEndDate: z.coerce.date().optional().openapi({
    example: "2026-05-01T00:00:00.000Z",
  }),

  price: RupeeAmountSchema.optional().openapi({
    example: 16500,
  }),

  adultPrice: RupeeAmountSchema.optional().openapi({
    example: 16500,
  }),

  childPrice: RupeeAmountSchema.optional().openapi({
    example: 12000,
  }),

  allowPartialPayment: z.boolean().optional().default(false).openapi({
    example: true,
  }),

  depositType: z.enum(["PERCENTAGE", "FIXED"]).optional().openapi({
    example: "PERCENTAGE",
  }),

  depositValue: z.number().positive().optional().openapi({
    example: 25,
  }),

  balanceDueDaysBeforeStart: z.number().int().positive().optional().openapi({
    example: 7,
  }),

  currency: z.string().optional().openapi({
    example: "INR",
  }),

  minParticipants: z.number().int().positive().openapi({
    example: 5,
  }),

  maxParticipants: z.number().int().positive().openapi({
    example: 12,
  }),

  cancellationPolicy: z.string().optional().openapi({
    example: "Free cancellation up to 7 days before departure.",
  }),
});

export const UpdatePackageScheduleSchema = z.object({
  startDate: z.coerce.date().optional().openapi({
    example: "2026-05-10T00:00:00.000Z",
  }),

  endDate: z.coerce.date().optional().openapi({
    example: "2026-05-15T00:00:00.000Z",
  }),

  bookingStartDate: z.coerce.date().optional().openapi({
    example: "2026-03-01T00:00:00.000Z",
  }),

  bookingEndDate: z.coerce.date().optional().openapi({
    example: "2026-05-08T00:00:00.000Z",
  }),

  price: RupeeAmountSchema.nullable().optional().openapi({
  example: 18000,
}),

adultPrice: RupeeAmountSchema.nullable().optional().openapi({
  example: 18000,
}),

childPrice: RupeeAmountSchema.nullable().optional().openapi({
  example: 13000,
}),

  allowPartialPayment: z.boolean().optional().openapi({
    example: false,
  }),

  depositType: z.enum(["PERCENTAGE", "FIXED"]).nullable().optional().openapi({
    example: "PERCENTAGE",
  }),

  depositValue: z.number().positive().nullable().optional().openapi({
    example: 25,
  }),

  balanceDueDaysBeforeStart: z.number().int().positive().nullable().optional().openapi({
    example: 7,
  }),
  currency: z.string().optional().openapi({
    example: "INR",
  }),

  minParticipants: z.number().int().positive().optional().openapi({
    example: 5,
  }),

  maxParticipants: z.number().int().positive().optional().openapi({
    example: 15,
  }),

  cancellationPolicy: z.string().optional().openapi({
    example: "Free cancellation up to 5 days before departure.",
  }),
});

export const UpdatePackageScheduleTypeSchema = z.object({
  scheduleType: z.enum(["FIXED", "FLEXIBLE"]).openapi({
    example: "FIXED",
  }),
});


export const CancelPackageScheduleSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(5, "Reason must be at least 5 characters")
    .max(500, "Reason must be at most 500 characters")
    .openapi({
      example: "Trail bridge reconstruction and seasonal pass closure.",
    }),
});

export const BulkCancelPackageSchedulesSchema = z.object({
  scheduleIds: z
    .array(z.string().min(1))
    .min(1, "At least one schedule ID is required")
    .openapi({
      example: [
        "01a0b469-20fb-795b-98ca-89e931968a13",
        "01a0b469-20fb-795b-98ca-89e931968a14",
      ],
    }),

  reason: z
    .string()
    .trim()
    .min(5, "Reason must be at least 5 characters")
    .max(500, "Reason must be at most 500 characters")
    .openapi({
      example: "Trail bridge reconstruction and seasonal pass closure.",
    }),
});


export const GetMyActivitiesQuerySchema = z.object({
  search: z
    .string()
    .optional()
    .openapi({
      example: "Hampta",
    }),

  status: z
    .enum(["DRAFT", "PUBLISHED", "INACTIVE", "CANCELLED"])
    .optional()
    .openapi({
      example: "PUBLISHED",
    }),

  sortBy: z
    .enum(["newest", "oldest"])
    .optional()
    .default("newest")
    .openapi({
      example: "newest",
    }),

  page: z.coerce
    .number()
    .int()
    .min(1)
    .optional()
    .default(1)
    .openapi({
      example: 1,
    }),

  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(50)
    .optional()
    .default(10)
    .openapi({
      example: 10,
    }),
});


export const SearchPackagesQuerySchema = z.object({
  search: z
    .string()
    .min(1)
    .optional()
    .openapi({
      example: "Triund",
    }),

  difficulty: z
    .nativeEnum(Difficulty)
    .optional()
    .openapi({
      example: "MODERATE",
    }),

  startDate: z.coerce
    .date()
    .optional()
    .openapi({
      example: "2026-10-10",
    }),

  endDate: z.coerce
    .date()
    .optional()
    .openapi({
      example: "2026-10-20",
    }),

  minPrice: z.coerce
    .number()
    .min(0)
    .optional()
    .openapi({
      example: 1000,
    }),

  maxPrice: z.coerce
    .number()
    .min(0)
    .optional()
    .openapi({
      example: 5000,
    }),

  minDuration: z.coerce
    .number()
    .int()
    .min(1)
    .optional()
    .openapi({
      example: 2,
    }),

  maxDuration: z.coerce
    .number()
    .int()
    .min(1)
    .optional()
    .openapi({
      example: 5,
    }),

  page: z.coerce
    .number()
    .int()
    .min(1)
    .optional()
    .default(1)
    .openapi({
      example: 1,
    }),

  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(50)
    .optional()
    .default(12)
    .openapi({
      example: 12,
    }),
}).superRefine((query, context) => {
  if (
    query.minPrice !== undefined &&
    query.maxPrice !== undefined &&
    query.minPrice > query.maxPrice
  ) {
    context.addIssue({
      code: "custom",
      path: ["maxPrice"],
      message: "maxPrice must be greater than or equal to minPrice",
    });
  }

  if (
    query.minDuration !== undefined &&
    query.maxDuration !== undefined &&
    query.minDuration > query.maxDuration
  ) {
    context.addIssue({
      code: "custom",
      path: ["maxDuration"],
      message: "maxDuration must be greater than or equal to minDuration",
    });
  }
});


export const PublicPackageDetailParamSchema = z.object({
  id: z
    .string()
    .min(1, "Package ID is required")
    .openapi({
      example: "01a0b469-20fb-795b-98ca-89e931968a12",
    }),
});


export const LocationPackagesQuerySchema = z.object({
  page: z.coerce
    .number()
    .int()
    .min(1)
    .optional()
    .default(1)
    .openapi({ example: 1 }),

  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(50)
    .optional()
    .default(12)
    .openapi({ example: 12 }),
});

export const LocationIdParamSchema = z.object({
  locationId: z.string().min(1, "Location ID is required").openapi({
    example: "STATE:5",
  }),
});


export const UpcomingDeparturesQuerySchema = z.object({
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(20)
    .optional()
    .default(8)
    .openapi({
      example: 8,
    }),
});


export const CompletePackageScheduleParamsSchema = z.object({
  packageId: z.string().min(1, "Package ID is required").openapi({
    example: "01a0b469-20fb-795b-98ca-89e931968a12",
  }),
  scheduleId: z.string().min(1, "Schedule ID is required").openapi({
    example: "01a0b469-20fb-795b-98ca-89e931968a13",
  }),
});



// --- Packages for one trek (trek-packages-listing-checklist.md) ------------

export const TrekPackagesParamSchema = z.object({
  masterTrekId: z
    .string()
    .min(1, "Master trek ID is required")
    .openapi({
      param: { name: "masterTrekId", in: "path" },
      example: "01a0f0c5-c374-76be-9292-0f60c310a7e7",
    }),
});

export const TrekPackagesQuerySchema = z.object({
  difficulty: z.nativeEnum(Difficulty).optional(),
  startDate: z.coerce.date().optional().openapi({
    description: "Only packages with a departure on or after this date.",
    example: "2026-12-01",
  }),
  endDate: z.coerce.date().optional().openapi({
    description: "Only packages with a departure on or before this date.",
    example: "2026-12-31",
  }),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  minDuration: z.coerce.number().int().min(1).optional(),
  maxDuration: z.coerce.number().int().min(1).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
  minRating: z.coerce.number().min(1).max(5).optional().openapi({
    description: "Minimum average review rating (1-5). Packages without reviews are excluded when set.",
    example: 4,
  }),
  tag: z
    .union([z.string(), z.array(z.string())])
    .transform((value) => (Array.isArray(value) ? value : [value]))
    .optional()
    .openapi({
      description: "Vendor or platform tag slug; repeat to match any of several (?tag=camping&tag=snow).",
      example: "camping",
    }),
  sort: z
    .enum(["bookings_desc", "price_asc", "price_desc", "rating_desc", "newest"])
    .default("bookings_desc")
    .openapi({
      description: "Default bookings_desc (most booked in the last 90 days). Missing prices/ratings sort last.",
      example: "bookings_desc",
    }),
});
