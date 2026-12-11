import { z } from "@hono/zod-openapi";
import { DUPLICATE_DAY_MESSAGE, hasUniqueDayNumbers } from "../utils/day-numbers.js";
import { Difficulty, ItineraryType, TrekStatus } from "@mono/database";
import { TIME_OF_DAY, TIME_OF_DAY_MESSAGE, itineraryProblems } from "../utils/itinerary-type.js";
import { TableQuerySchema } from "../utils/table-page.js";

/** Admin trek list: optional status filter; staff see every status by default. */
export const MasterTrekAdminListQuerySchema = TableQuerySchema.extend({
  status: z.enum(TrekStatus).optional().openapi({ description: "Only treks with this status" }),
});
export type MasterTrekAdminListQuery = z.infer<typeof MasterTrekAdminListQuerySchema>;


export const ActivityInputSchema = z.object({
  name: z.string().min(1).openapi({
    example: "Camping",
  }),

  description: z.string().optional().openapi({
    example: "Night camping activity",
  }),

  iconUrl: z.string().url().optional().openapi({
    example:
      "https://res.cloudinary.com/demo/image/upload/camping.png",
  }),

  iconMediaId: z.string().trim().min(1).optional().openapi({
    description: "Media id of a confirmed ICON upload by staff. Used instead of iconUrl when sent.",
  }),
});

export const TrekItineraryDayInputSchema = z.object({
  dayNumber: z.number().int().positive().openapi({
    description: "Multi-day routes: the day number. Single-day routes: the stop's order (1, 2, 3...).",
    example: 1,
  }),

  time: z.string().regex(TIME_OF_DAY, TIME_OF_DAY_MESSAGE).optional().openapi({
    description: "Single-day routes only: the stop's time of day (24-hour), required for every stop.",
    example: "06:00",
  }),

  title: z.string().min(1).openapi({
    example: "Sankri to Juda Ka Talab",
  }),

  description: z.string().optional().openapi({
    example: "Trek through dense pine forest.",
  }),

  startLocation: z.string().optional().openapi({
    example: "Sankri",
  }),

  endLocation: z.string().optional().openapi({
    example: "Juda Ka Talab",
  }),

  distanceKm: z.number().positive().optional().openapi({
    example: 4,
  }),

  duration: z.string().optional().openapi({
    example: "4 hours",
  }),

  altitude: z.number().positive().optional().openapi({
    example: 2780,
  }),

  imageUrls: z
  .array(z.string().url())
  .default([])
  .openapi({
    example: [
      "https://res.cloudinary.com/demo/image/upload/day-1-1.jpg",
      "https://res.cloudinary.com/demo/image/upload/day-1-2.jpg",
    ],
  }),

  imageMediaIds: z
    .array(z.string().trim().min(1))
    .optional()
    .openapi({
      description: "Media ids of confirmed TREK_GALLERY or ITINERARY_IMAGE uploads by staff. Replace imageUrls when sent.",
    }),

  activities: z
    .array(ActivityInputSchema)
    .default([])
    .openapi({
      example: [
        {
          name: "Camping",
          description: "Night camping at Juda Ka Talab",
          iconUrl:
            "https://res.cloudinary.com/demo/image/upload/camping.png",
        },
      ],
    }),
});

export const TrekRouteInputSchema = z.object({
  name: z.string().min(1).openapi({
    example: "Standard Route",
  }),

  description: z.string().optional().openapi({
    example: "Most commonly used route for this trek.",
  }),

  distanceKm: z.number().positive().optional().openapi({
    example: 20,
  }),

  difficulty: z
  .nativeEnum(Difficulty)
  .optional()
  .openapi({
    example: Difficulty.MODERATE,
  }),
  
  elevationGain: z.number().optional().openapi({
    example: 1200,
  }),

  ascentTime: z.string().optional().openapi({
    example: "7 hours",
  }),

  descentTime: z.string().optional().openapi({
    example: "5 hours",
  }),

  ascentDistanceKm: z.number().min(0).optional().openapi({
    example: 6.5,
  }),

  descentDistanceKm: z.number().min(0).optional().openapi({
    example: 4,
  }),

  startPoint: z.string().optional().openapi({
    example: "Sankri",
  }),

  endPoint: z.string().optional().openapi({
    example: "Kedarkantha Summit",
  }),

  isPopular: z.boolean().default(false).openapi({
    example: true,
  }),

  isDefault: z.boolean().default(false).openapi({
    example: true,
  }),

  itineraryType: z.enum(ItineraryType).default("MULTI_DAY").openapi({
    description: "MULTI_DAY: numbered days. SINGLE_DAY: timed stops through one day (each itinerary item needs a time; dayNumber is the stop's order). The default for packages built from this route; a vendor may still choose the other type.",
    example: "MULTI_DAY",
  }),

  itineraryDays: z
    .array(TrekItineraryDayInputSchema)
    .refine(hasUniqueDayNumbers, DUPLICATE_DAY_MESSAGE)
    .default([])
    .openapi({
      example: [
        {
          dayNumber: 1,
          title: "Sankri to Juda Ka Talab",
          description: "Trek through dense pine forest.",
          startLocation: "Sankri",
          endLocation: "Juda Ka Talab",
          distanceKm: 4,
          duration: "4 hours",
          altitude: 2780,

            imageUrls: [
      "https://res.cloudinary.com/demo/image/upload/day-1-1.jpg",
      "https://res.cloudinary.com/demo/image/upload/day-1-2.jpg",
    ],

          activities: [
            {
              name: "Camping",
              description: "Night camping at Juda Ka Talab",
              iconUrl:
                "https://res.cloudinary.com/demo/image/upload/camping.png",
            },
          ],
        },
      ],
    }),
}).superRefine((route, ctx) => {
  for (const message of itineraryProblems(route.itineraryType, route.itineraryDays)) {
    ctx.addIssue({ code: "custom", path: ["itineraryDays"], message });
  }
});

export const MasterTrekFaqInputSchema = z.object({
  question: z.string().min(1).openapi({
    example: "What is the best time to visit?",
  }),

  answer: z.string().min(1).openapi({
    example: "The best time to visit is from December to April.",
  }),

  order: z.number().int().nonnegative().optional().openapi({
    example: 0,
  }),
});

export const CreateMasterTrekSchema = z.object({
  name: z.string().min(1).openapi({
    example: "Kedarkantha Trek",
  }),

  shortDescription: z.string().openapi({
    example: "A popular winter trek in Uttarakhand.",
  }),

  description: z.string().min(1).openapi({
    example:
      "A complete description of the Kedarkantha trek.",
  }),

  summary: z
    .string()
    .trim()
    .max(300, "Summary must be at most 300 characters")
    .nullable()
    .optional()
    .openapi({
      description: "Short callout shown in the trek overview. Plain text.",
      example: "A crossover trek from the green Kullu valley to the barren Spiti desert.",
    }),

  highlights: z
    .array(z.string().trim().min(1, "Highlight cannot be empty").max(160, "Each highlight must be at most 160 characters"))
    .max(6, "At most 6 highlights")
    .optional()
    .openapi({
      example: ["Camp beside Chandratal lake", "Cross Hampta Pass at 4,270 m"],
    }),

  isFeatured: z.boolean().optional().openapi({
    description: "Show in the Featured Treks sections (homepage and trek page).",
    example: true,
  }),

  featuredRank: z
    .number()
    .int()
    .min(1, "Featured rank starts at 1")
    .nullable()
    .optional()
    .openapi({
      description: "Order among featured treks; 1 shows first. Null = after ranked treks, most recently featured first.",
      example: 1,
    }),

  tagline: z.string().optional().openapi({
    example: "Walk through the snow.",
  }),

  difficulty: z
  .nativeEnum(Difficulty)
  .openapi({
    example: Difficulty.MODERATE,
  }),

  durationDays: z.number().int().positive().openapi({
    example: 6,
  }),

  durationHours: z.number().positive().max(24).nullable().optional().openapi({
    description: "Single-day treks: duration in hours (send durationDays 1). Lists and cards show it instead of days.",
    example: 6,
  }),

  maxAltitude: z.number().positive().openapi({
    example: 3810,
  }),

  distanceKm: z.number().positive().openapi({
    example: 20,
  }),

  distinctRoutes: z
    .number()
    .int()
    .positive()
    .openapi({
      example: 2,
    }),

  locationId: z.string().min(1).openapi({
    example: "ULB:248211",
  }),

  latitude: z.number().openapi({
    example: 31.022,
  }),

  longitude: z.number().openapi({
    example: 78.17,
  }),

  bestSeason: z.string().openapi({
    example: "December to April",
  }),

  beginnerFriendly: z.boolean().openapi({
    example: true,
  }),

  overview: z.string().openapi({
    example:
      "A scenic winter trek suitable for beginners.",
  }),

  howToReach: z
    .array(
      z.object({
        mode: z.string().trim().min(1, "Transport mode is required").max(60),
        description: z.string().trim().min(1, "Description is required").max(2000),
      }),
    )
    .min(1, "Add at least one way to reach the trek")
    .max(10)
    .openapi({
      description: "Ordered list; array order is display order. Save the whole list at once.",
      example: [
        { mode: "By Train", description: "Dehradun is the nearest railway station." },
        { mode: "By Road", description: "Drive from Dehradun to Sankri (about 8 hours)." },
      ],
    }),

  fitnessInfo: z.string().openapi({
    example:
      "Basic cardiovascular fitness is recommended.",
  }),

  safetyInfo: z.string().openapi({
    example:
      "Carry proper winter gear and follow your guide.",
  }),

  permitInfo: z.string().openapi({
    example: "Forest permits may be required.",
  }),

  sustainabilityInfo: z.string().openapi({
    example:
      "Avoid single-use plastics and follow leave-no-trace practices.",
  }),

  // Cover and gallery: URLs, or media ids of staff uploads (admin-access-checklist.md §8).
  // A new trek needs a cover from one of the two.
  coverImageUrl: z.string().url().optional().openapi({
    description: "Required on create unless coverImageMediaId is sent.",
    example:
      "https://res.cloudinary.com/demo/image/upload/kedarkantha-cover.jpg",
  }),

  coverImageMediaId: z.string().trim().min(1).optional().openapi({
    description: "Media id of a confirmed TREK_COVER (or TREK_GALLERY) upload by staff. Used instead of coverImageUrl when sent.",
  }),

  videoUrl: z.string().url().optional().openapi({
    example:
      "https://example.com/kedarkantha-video.mp4",
  }),

  galleryMediaIds: z
    .array(z.string().trim().min(1))
    .optional()
    .openapi({
      description: "Media ids of confirmed TREK_GALLERY uploads by staff, in order. Replace galleryImages when sent.",
    }),

  galleryImages: z
    .array(z.string().url())
    .optional()
    .openapi({
      example: [
        "https://res.cloudinary.com/demo/image/upload/kedarkantha-1.jpg",
        "https://res.cloudinary.com/demo/image/upload/kedarkantha-2.jpg",
      ],
    }),

  status: z
    .enum([
      "DRAFT",
      "ACTIVE",
      "INACTIVE",
      "ARCHIVED",
    ])
    .openapi({
      example: "DRAFT",
    }),

  activities: z
    .array(ActivityInputSchema)
    .openapi({
      example: [
        {
          name: "Camping",
          description: "Night camping activity",
          iconUrl:
            "https://res.cloudinary.com/demo/image/upload/camping.png",
        },
      ],
    }),

  routes: z
    .array(TrekRouteInputSchema)
    .openapi({
      example: [
        {
          name: "Standard Route",
          description:
            "Most commonly used route for this trek.",
          distanceKm: 20,
          difficulty: Difficulty.MODERATE,
          elevationGain: 1200,
          ascentTime: "7 hours",
          descentTime: "5 hours",
          startPoint: "Sankri",
          endPoint: "Kedarkantha Summit",
          isPopular: true,
          isDefault: true,

          itineraryDays: [
            {
              dayNumber: 1,
              title: "Sankri to Juda Ka Talab",
              description:
                "Trek through dense pine forest.",
              startLocation: "Sankri",
              endLocation: "Juda Ka Talab",
              distanceKm: 4,
              duration: "4 hours",
              altitude: 2780,


    imageUrls: [
      "https://res.cloudinary.com/demo/image/upload/day-1-1.jpg",
      "https://res.cloudinary.com/demo/image/upload/day-1-2.jpg",
    ],

              activities: [
                {
                  name: "Camping",
                  description:
                    "Night camping at Juda Ka Talab",
                  iconUrl:
                    "https://res.cloudinary.com/demo/image/upload/camping.png",
                },
              ],
            },
          ],
        },
      ],
    }),

  faqs: z
    .array(MasterTrekFaqInputSchema)
    .openapi({
      example: [
        {
          question: "What is the best time to visit?",
          answer: "The best time to visit is from December to April.",
          order: 0,
        },
      ],
    }),
});

export const UpdateMasterTrekSchema =
  CreateMasterTrekSchema.partial();

export const TrekCardListQuerySchema = z.object({
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(24)
    .default(8)
    .openapi({ example: 8 }),
});
