import { HoursSchema } from "./hours.validator.js";
import { TableQuerySchema } from "../utils/table-page.js";
import { pageQuery } from "../utils/cursor-page.js";
import { z } from "@hono/zod-openapi";
import { isWholePaise } from "../utils/money.js";
import { DUPLICATE_DAY_MESSAGE, hasUniqueDayNumbers } from "../utils/day-numbers.js";
import { Difficulty, ItineraryType, PackageStatus } from "@mono/database";
import { TIME_OF_DAY, TIME_OF_DAY_MESSAGE } from "../utils/itinerary-type.js";
import { MediaIdSchema, bothSent } from "./upload.validator.js";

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

  ascentTime: HoursSchema.nullable().optional(),

  descentDistanceKm: z.number().min(0).max(100).nullable().optional().openapi({
    example: 4,
  }),

  descentTime: HoursSchema.nullable().optional(),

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

  // No difficulty: a package always has its master trek's difficulty
  // (package-create-checklist.md §2). A difficulty sent here is ignored.

  durationDays: z
    .coerce
    .number()
    .int()
    .positive()
    .optional()
    .openapi({
      description: "Set from the itinerary once it exists (a single-day itinerary counts as 1 day).",
      example: 6,
    }),

  durationHours: z
    .number()
    .positive()
    .max(24)
    .nullable()
    .optional()
    .openapi({
      description: "Single-day packages: duration in hours, shown instead of days. null clears it.",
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
      description: "Deprecated: send galleryMediaIds. The full gallery, in order.",
      example: [
        "https://example.com/kedarkantha-1.jpg",
        "https://example.com/kedarkantha-2.jpg",
      ],
    }),

  galleryMediaIds: z
    .array(MediaIdSchema)
    .optional()
    .openapi({
      description: "The full gallery, in order, as media ids: confirmed PACKAGE_GALLERY uploads of the caller, or TREK_GALLERY/TREK_COVER media of the package's master trek. Use instead of galleryImages.",
    }),
}).superRefine((data, ctx) => {
  if (bothSent(data.galleryImages, data.galleryMediaIds)) {
    ctx.addIssue({ code: "custom", path: ["galleryMediaIds"], message: "Send galleryMediaIds or galleryImages, not both" });
  }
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
    .openapi({
      description: "Multi-day itineraries: the day number. Single-day itineraries: the stop's order (1, 2, 3...).",
      example: 1,
    }),

  time: z
    .string()
    .regex(TIME_OF_DAY, TIME_OF_DAY_MESSAGE)
    .optional()
    .openapi({
      description: "Single-day itineraries only: the stop's time of day (24-hour), required for every stop.",
      example: "06:00",
    }),

  title: z
    .string()
    .min(1, "Day title is required")
    .openapi({ example: "Sankri to Juda Ka Talab" }),

  description: z
    .string()
    .openapi({
      example: "Trek through dense pine forest to Juda Ka Talab.",
    }),

  // Start, end and duration are optional (package-create-checklist.md §6).
  startLocation: z
    .string()
    .trim()
    .optional()
    .transform((value) => value || undefined)
    .openapi({ example: "Sankri" }),

  endLocation: z
    .string()
    .trim()
    .optional()
    .transform((value) => value || undefined)
    .openapi({ example: "Juda Ka Talab" }),

  distanceKm: z
    .number()
    .positive()
    .openapi({ example: 4 }),

  duration: z
    .string()
    .trim()
    .optional()
    .transform((value) => value || undefined)
    .openapi({ example: "4 hours" }),

  altitude: z
    .number()
    .positive()
    .openapi({ description: "Metres.", example: 2780 }),

  imageUrls: z
    .array(z.string().url())
    .optional()
    .openapi({
      description: "Deprecated: send imageMediaIds.",
      example: [
        "https://res.cloudinary.com/demo/image/upload/day-1-1.jpg",
      ],
    }),

  imageMediaIds: z
    .array(MediaIdSchema)
    .optional()
    .openapi({
      description: "Media ids: confirmed ITINERARY_IMAGE uploads of the caller, or photos of the route template's days. Use instead of imageUrls.",
    }),
}).superRefine((data, ctx) => {
  if (bothSent(data.imageUrls, data.imageMediaIds)) {
    ctx.addIssue({ code: "custom", path: ["imageMediaIds"], message: "Send imageMediaIds or imageUrls, not both" });
  }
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
    .min(1, "Route ID cannot be empty")
    .optional()
    .openapi({
      description: "The master trek route the days were prefilled from (a template, optional). Without it the itinerary is the vendor's own from scratch.",
      example: "01a0b464-0c2e-76f7-943b-15c39886dd68",
    }),

  itineraryType: z
    .enum(ItineraryType)
    .optional()
    .openapi({
      description: "MULTI_DAY (numbered days) or SINGLE_DAY (timed stops). Defaults to the route's type when routeId is sent, else MULTI_DAY. May differ from the route's.",
      example: "SINGLE_DAY",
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

  time: z
    .string()
    .regex(TIME_OF_DAY, TIME_OF_DAY_MESSAGE)
    .optional()
    .openapi({
      description: "Single-day itineraries only: the stop's time of day.",
      example: "09:30",
    }),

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
      description: "Deprecated: send imageMediaIds.",
      example: [
        "https://res.cloudinary.com/demo/image/upload/day-2.jpg",
      ],
    }),

  imageMediaIds: z
    .array(MediaIdSchema)
    .optional()
    .openapi({
      description: "Media ids: confirmed ITINERARY_IMAGE uploads of the caller, or photos of the route template's days.",
    }),
}).superRefine((data, ctx) => {
  if (bothSent(data.imageUrls, data.imageMediaIds)) {
    ctx.addIssue({ code: "custom", path: ["imageMediaIds"], message: "Send imageMediaIds or imageUrls, not both" });
  }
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
  participants: z.enum(["ADULTS_ONLY", "ADULTS_AND_CHILDREN", "ALL_AGES"]).optional(),
  minChildAge: z.number().int().min(1).max(18).nullable().optional(),
  maxChildAge: z.number().int().min(1).max(18).nullable().optional(),
  defaultAdultPrice: RupeeAmountSchema.nullable().optional(),
  defaultChildPrice: z.number().nonnegative().refine(isWholePaise).nullable().optional(),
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

  // Estimates that prefill new departures (package-create-checklist.md §3).
  defaultPrice: RupeeAmountSchema.nullable().optional().openapi({
    description: "Base price per trekker in rupees; prefills each new departure's price. null clears it.",
    example: 16500,
  }),

  defaultGroupSize: z.number().int().positive().max(500).nullable().optional().openapi({
    description: "Approximate group size; prefills each new departure's maxParticipants. null clears it.",
    example: 12,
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

  childPrice: z.number().nonnegative().refine(isWholePaise).optional().openapi({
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

  minParticipants: z.number().int().positive().optional().openapi({
    description: "Defaults to 1.",
    example: 5,
  }),

  maxParticipants: z.number().int().positive().optional().openapi({
    description: "Defaults to the package's defaultGroupSize.",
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

childPrice: z.number().nonnegative().refine(isWholePaise).nullable().optional().openapi({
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


/** Staff only. null removes the rating. */
export const EcoRatingSchema = z.object({
  ecoRating: z.number().int().min(1).max(5).nullable().openapi({ example: 4 }),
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


export const GetMyActivitiesQuerySchema = TableQuerySchema.extend({
  state: z.enum(["ACTIVE", "INACTIVE", "DRAFT", "CLOSED"]).optional().openapi({
    description: "ACTIVE: trekkers can book it. INACTIVE: published without a bookable departure, or deactivated. CLOSED: closed for good (PATCH /{id}/close).",
  }),
  difficulty: z.enum(["EASY", "MODERATE", "DIFFICULT", "PRO"]).optional(),
  minDays: z.coerce.number().int().positive().optional(),
  maxDays: z.coerce.number().int().positive().optional(),

  teamId: z
    .string()
    .min(1)
    .optional()
    .openapi({
      description: "Team account: that team's packages (caller must be an active member). Without it: the caller's personal packages only (no team).",
      example: "01a0c26b-3311-71ee-a28b-993a58ba431c",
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

});


export const SearchPackagesQuerySchema = TableQuerySchema.extend({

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


export const LocationPackagesQuerySchema = TableQuerySchema.extend({
  page: z.coerce
    .number()
    .int()
    .min(1)
    .optional()
    .default(1)
    .openapi({ example: 1 }),

});

export const LocationIdParamSchema = z.object({
  locationId: z.string().min(1, "Location ID is required").openapi({
    example: "STATE:5",
  }),
});


export const UpcomingDeparturesQuerySchema = pageQuery(z.string().datetime()).extend({
  sort: z.enum(["soonest", "popular"]).default("soonest").openapi({
    description: "soonest (default): earliest departure first. popular: most confirmed bookings on departures in the next 60 days, then earliest. Keep the same sort when passing cursor.",
  }),
});

export const PublicPackageDetailQuerySchema = z.object({
  months: z.coerce.number().int().min(1).max(12).optional().openapi({
    description: "Return only the departures of the first months (1-12), counted from the first open departure, with nextFrom for GET /public/{id}/departures. Without it, every open departure.",
    example: 6,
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

export const TrekPackagesQuerySchema = TableQuerySchema.extend({
  childFriendly: z.enum(["true", "false"]).transform(value => value === "true").optional(),
  childAge: z.coerce.number().int().min(1).max(18).optional(),
  masterTrekId: z.string().min(1).optional(),
  locationId: z.string().min(1).optional(),
  difficulty: z.union([z.nativeEnum(Difficulty), z.array(z.nativeEnum(Difficulty))])
    .transform((value) => Array.isArray(value) ? value : [value])
    .optional(),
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
  minRating: z.coerce.number().min(1).max(5).optional().openapi({
    description: "Minimum average review rating (1-5). Packages without reviews are excluded when set.",
    example: 4,
  }),
  minEcoRating: z.coerce.number().int().min(1).max(5).optional().openapi({
    description: "Minimum eco rating (1-5), set by staff. Unrated packages are excluded when set.",
    example: 3,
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
    .enum(["bookings_desc", "price_asc", "price_desc", "rating_desc", "newest", "departure_asc"])
    .default("bookings_desc")
    .openapi({
      description: "Default bookings_desc (most booked in the last 90 days). Missing prices/ratings sort last.",
      example: "bookings_desc",
    }),
});
