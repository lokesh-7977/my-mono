import type { DepositType, Difficulty, ItineraryType, PackageStatus, ScheduleStatus, ScheduleType, VendorType } from "@mono/database";
import type { BulkCancelPackageSchedulesSchema, CancelPackageScheduleSchema, CreatePackageItinerarySchema, CreatePackageScheduleSchema, GetMyActivitiesQuerySchema, LocationPackagesQuerySchema, PackageItineraryDaySchema, SearchPackagesQuerySchema, UpcomingDeparturesQuerySchema, UpdatePackageBasicsSchema, UpdatePackageInclusionsSchema, UpdatePackageItineraryDaySchema, UpdatePackageScheduleSchema, UpdatePackageScheduleTypeSchema } from "../validators/package.validator.js";
import z from "zod";

export type CreatePackageInput = {
  masterTrekId: string;
  teamId?: string;
};
export type CreatePackageResponse = {
  id: string;
  masterTrekId: string;
  teamId: string | null;
  createdByUserId: string;

  title: string | null;
  description: string | null;
  locationId: string | null;
  difficulty: Difficulty | null;
  durationDays: number | null;
  distanceKm: number | null;

  status: PackageStatus;
  createdAt: Date;
  updatedAt: Date;
};

export type UpdatePackageBasicsInput =
  z.infer<typeof UpdatePackageBasicsSchema>;

export type UpdatePackageBasicsResponse = {
  id: string;
  masterTrekId: string;
  createdByUserId: string;

  title: string | null;
  description: string | null;

  locationId: string | null;
  location: {
    id: string;
    name: string;
    type: string;
  } | null;

  difficulty: Difficulty | null;
  durationDays: number | null;
  distanceKm: number | null;

  galleryImages: string[];

  status: PackageStatus;

  createdAt: Date;
  updatedAt: Date;
};


export type GetPackageItineraryResponse = {
  routeId: string;
  routeName: string;
  /** The route's type: the default for the package's itinerary. */
  itineraryType: ItineraryType;

  days: {
    /** Multi-day: the day. Single-day: the stop's order. */
    dayNumber: number;
    /** Single-day stops: time of day ("HH:MM"). */
    time: string | null;
    title: string;
    description: string | null;

    startLocation: string | null;
    endLocation: string | null;

    distanceKm: number | null;
    duration: string | null;
    altitude: number | null;

    imageUrls: string[];

    activities: {
      id: string;
      name: string;
      description: string | null;
      iconUrl: string | null;
    }[];
  }[];
};


export type GetPackageRoutesResponse = {
  id: string;
  name: string;
  description: string | null;

  distanceKm: number | null;
  difficulty: Difficulty | null;
  elevationGain: number | null;

  ascentTime: string | null;
  descentTime: string | null;

  startPoint: string | null;
  endPoint: string | null;

  isPopular: boolean;
  itineraryType: ItineraryType;
}[];


export type CreatePackageItineraryInput =
  z.infer<typeof CreatePackageItinerarySchema>;

  export type CreatePackageItineraryResponse = {
  packageId: string;
  /** null when the itinerary was built without a route template. */
  routeId: string | null;
  itineraryType: ItineraryType;

  days: {
    id: string;
    dayNumber: number;
    title: string;
    description: string | null;

    startLocation: string | null;
    endLocation: string | null;

    distanceKm: number | null;
    duration: string | null;
    altitude: number | null;

    imageUrls: string[];

  
  }[];
};


export type UpdatePackageItineraryDayInput =
  z.infer<typeof UpdatePackageItineraryDaySchema>;

export type UpdatePackageItineraryDayResponse = {
  id: string;
  packageId: string;

  dayNumber: number;
  title: string;
  description: string | null;

  startLocation: string | null;
  endLocation: string | null;

  distanceKm: number | null;
  duration: string | null;
  altitude: number | null;

  imageUrls: string[];

 
  updatedAt: Date;
};

export type DeletePackageItineraryDayResponse = {
  id: string;
  dayNumber: number;
};


export type AddPackageItineraryDayInput =
  z.infer<typeof PackageItineraryDaySchema>;

export type AddPackageItineraryDayResponse = {
  id: string;
  packageId: string;

  dayNumber: number;
  title: string;
  description: string | null;

  startLocation: string | null;
  endLocation: string | null;

  distanceKm: number | null;
  duration: string | null;
  altitude: number | null;

  imageUrls: string[];


  createdAt: Date;
  updatedAt: Date;
};

export type UpdatePackageInclusionsInput =
  z.infer<typeof UpdatePackageInclusionsSchema>;

export type UpdatePackageInclusionsResponse = {
  id: string;

  inclusions: string[];
  highlights: string[];
  exclusions: string[];
  packingList: string[];

  fitnessAndExperienceRequirement: string | null;

  /** Rupees per trekker; prefills new departures. */
  defaultAdultPrice: number | null;
  defaultChildPrice: number | null;
  defaultPrice: number | null;
  /** Prefills new departures' maxParticipants. */
  defaultGroupSize: number | null;

  updatedAt: Date;
};

/** GET /api/package/{id}: the package as its editors see it (package-create-checklist.md §1). */
export type PackageOwnerResponse = {
  id: string;
  status: PackageStatus;
  createdByUserId: string;
  teamId: string | null;
  /** The route template the itinerary started from; null when built from scratch. */
  routeId: string | null;
  route: { id: string; name: string } | null;
  masterTrekId: string;
  masterTrek: {
    id: string;
    name: string;
    slug: string;
    difficulty: Difficulty;
    durationDays: number;
    durationHours: number | null;
    distanceKm: number | null;
    maxAltitude: number | null;
    locationId: string;
    coverImageUrl: string | null;
  };
  title: string | null;
  description: string | null;
  galleryImages: string[];
  locationId: string | null;
  location: { id: string; name: string; type: string } | null;
  /** Always the master trek's difficulty. */
  difficulty: Difficulty;
  distanceKm: number | null;
  durationDays: number | null;
  /** Single-day packages: hours. */
  durationHours: number | null;
  itineraryType: ItineraryType;
  ascentDistanceKm: number | null;
  ascentTime: string | null;
  descentDistanceKm: number | null;
  descentTime: string | null;
  highlights: string[];
  inclusions: string[];
  exclusions: string[];
  packingList: string[];
  fitnessAndExperienceRequirement: string | null;
  defaultAdultPrice: number | null;
  defaultChildPrice: number | null;
  defaultPrice: number | null;
  defaultGroupSize: number | null;
  itineraryDays: {
    id: string;
    dayNumber: number;
    time: string | null;
    title: string;
    description: string | null;
    startLocation: string | null;
    endLocation: string | null;
    distanceKm: number | null;
    duration: string | null;
    altitude: number | null;
    imageUrls: string[];
  }[];
  /** Number of departures (any status). */
  scheduleCount: number;
  /** What publish still needs; empty when the package can be published. */
  missingForPublish: string[];
  publishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type CreatePackageScheduleInput =
  z.infer<typeof CreatePackageScheduleSchema>;

export type CreatePackageScheduleResponse = {
  id: string;
  packageId: string;

  startDate: Date;
  endDate: Date;

  bookingStartDate: Date | null;
  bookingEndDate: Date | null;

  price: number | null;
adultPrice: number | null;
childPrice: number | null;
currency: string;

  allowPartialPayment: boolean;
  depositType: DepositType | null;
  depositValue: number | null;
  balanceDueDaysBeforeStart: number | null;

  minParticipants: number;
  maxParticipants: number;
  availableSeats: number;

  cancellationPolicy: string | null;

  status: ScheduleStatus;

  createdAt: Date;
  updatedAt: Date;
};

export type PackageScheduleDisplayStatus =
  | "NEW"
  | "AVAILABLE"
  | "SOLD_OUT"
  | "EXPIRED"
  | "CANCELLED"
  | "CLOSED"
  | "COMPLETED";

export type GetPackageSchedulesResponse = {
  id: string;
  packageId: string;

  startDate: Date;
  endDate: Date;

  bookingStartDate: Date | null;
  bookingEndDate: Date | null;

  price: number | null;
adultPrice: number | null;
childPrice: number | null;
currency: string;

  allowPartialPayment: boolean;
  depositType: DepositType | null;
  depositValue: number | null;
  balanceDueDaysBeforeStart: number | null;

  minParticipants: number;
  maxParticipants: number;
  availableSeats: number;

  cancellationPolicy: string | null;

  status: ScheduleStatus;
  displayStatus: PackageScheduleDisplayStatus;

  publishedAt: Date | null;
  cancelledAt: Date | null;
  cancellationReason: string | null;
  /** Set while the team has no guide qualified for this trek: cancelled and refunded at this time. */
  recoveryDeadline: Date | null;

  unpaidBookings: number;
  revenue: number;
  /** The vendor's latest request to cancel this departure, or null. */
  cancellationRequest: {
    id: string;
    status: "PENDING" | "APPROVED" | "REJECTED";
    reason: string;
    reviewNote: string | null;
    createdAt: Date;
  } | null;

  createdAt: Date;
  updatedAt: Date;
}[];


export type UpdatePackageScheduleInput =
  z.infer<typeof UpdatePackageScheduleSchema>;

export type UpdatePackageScheduleResponse = {
  id: string;
  packageId: string;

  startDate: Date;
  endDate: Date;

  bookingStartDate: Date | null;
  bookingEndDate: Date | null;

  price: number | null;
  adultPrice: number | null;
  childPrice: number | null;
  currency: string;

  allowPartialPayment: boolean;
  depositType: DepositType | null;
  depositValue: number | null;
  balanceDueDaysBeforeStart: number | null;

  minParticipants: number;
  maxParticipants: number;
  availableSeats: number;

  cancellationPolicy: string | null;

  status: ScheduleStatus;

  createdAt: Date;
  updatedAt: Date;
};


export type UpdatePackageScheduleTypeInput =
  z.infer<typeof UpdatePackageScheduleTypeSchema>;

export type UpdatePackageScheduleTypeResponse = {
  id: string;
  scheduleType: ScheduleType;
  updatedAt: Date;
};

export type CancelPackageScheduleInput =
  z.infer<typeof CancelPackageScheduleSchema>;

export type CancelPackageScheduleResponse = {
  id: string;
  packageId: string;
  status: ScheduleStatus;
  cancelledAt: Date | null;
  cancellationReason: string | null;
  updatedAt: Date;
};

export type BulkCancelPackageSchedulesInput =
  z.infer<typeof BulkCancelPackageSchedulesSchema>;

export type BulkCancelPackageSchedulesResponse = {
  cancelledCount: number;
};

export type OpenPackageScheduleResponse = {
  id: string;
  packageId: string;
  status: ScheduleStatus;
  publishedAt: Date | null;
  updatedAt: Date;
};


export type PublishPackageResponse = {
  id: string;
  title: string | null;
  status: PackageStatus;
  updatedAt: Date;
};

export type DeactivatePackageResponse = {
  id: string;
  title: string | null;
  status: PackageStatus;
  updatedAt: Date;
};


export type GetMyActivitiesQuery =
  z.infer<typeof GetMyActivitiesQuerySchema>;

export type MyActivityItem = {
  id: string;
  title: string | null;
  status: PackageStatus;
  durationDays: number | null;
  /** Single-day packages: duration in hours, shown instead of days. */
  durationHours: number | null;
  itineraryType: ItineraryType;

  nextSchedule: {
    id: string;
    price: number | null;
    adultPrice: number | null;
    childPrice: number | null;
    currency: string;
    startDate: Date;
    endDate: Date;
    availableSeats: number;
  } | null;
};

export type GetMyActivitiesResponse = {
  items: MyActivityItem[];

  pagination: {
    nextCursor: string | null;
    hasNextPage: boolean;
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};


export type SearchPackagesQuery = z.infer<
  typeof SearchPackagesQuerySchema
>;

export type PublicPackageSearchItem = {
  id: string;
  title: string | null;
  galleryImages: string[];

  location: {
    id: string;
    name: string;
  } | null;

 difficulty: Difficulty | null;

  durationDays: number | null;
  /** Single-day packages: duration in hours, shown instead of days. */
  durationHours: number | null;
  itineraryType: ItineraryType;

  trekLeader: {
    id: string;
    name: string | null;
    avatarUrl: string | null;
  } | null;

  rating: number | null;

  startingPrice: number | null;
  originalPrice: number | null;
  currency: string | null;
};

export type SearchPackagesResponse = {
  items: PublicPackageSearchItem[];

  pagination: {
    nextCursor: string | null;
    hasNextPage: boolean;
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};


export type PublicPackageSchedule = {
  id: string;
  startDate: Date;
  endDate: Date;

  bookingStartDate: Date | null;
  bookingEndDate: Date | null;

  price: number | null;
  adultPrice: number | null;
  childPrice: number | null;
  currency: string;

  minParticipants: number;
  maxParticipants: number;
  availableSeats: number;

  cancellationPolicy: string | null;
};

export type PublicPackageItineraryDay = {
  id: string;
  dayNumber: number;
  title: string;
  description: string | null;

  startLocation: string | null;
  endLocation: string | null;

  distanceKm: number | null;
  duration: string | null;
  altitude: number | null;

  imageUrls: string[];
};



export type PublicPackageDetail = {
  participants: string; minChildAge: number | null; maxChildAge: number | null;
  id: string;

  title: string | null;
  description: string | null;

  galleryImages: string[];

  location: {
    id: string;
    name: string;
  } | null;

  difficulty: Difficulty | null;
  durationDays: number | null;
  /** Single-day packages: duration in hours, shown instead of days. */
  durationHours: number | null;
  itineraryType: ItineraryType;
  distanceKm: number | null;
  /** Scoutripper's own rating, 1 to 5; null until staff rate the package. */
  ecoRating: number | null;

  trekLeader: {
    id: string;
    name: string | null;
    avatarUrl: string | null;
    /** VendorProfile id for /host/{hostId}; null when the vendor is not approved. */
    hostId: string | null;
  } & GuideProfile;

  itineraryDays: PublicPackageItineraryDay[];

  inclusions: string[];
  highlights: string[];

  /** Resolved badges and labels, ordered, at most 8 (package-tagging-checklist.md). */
  tags: import("../services/package-tags.service.js").ResolvedTag[];

  /** Ascent/descent stat cards; null hides the card. */
  ascentDistanceKm: number | null;
  ascentTime: string | null;
  descentDistanceKm: number | null;
  descentTime: string | null;
  exclusions: string[];
  packingList: string[];

  fitnessAndExperienceRequirement: string | null;

  meetingPoint: string | null;
  instructions: string | null;

  trekInfo: {
    name: string;

    overview: string | null;
    howToReach: { mode: string; description: string }[];

    fitnessInfo: string | null;
    safetyInfo: string | null;
    permitInfo: string | null;
    sustainabilityInfo: string | null;

    bestSeason: string | null;
    beginnerFriendly: boolean;

    maxAltitude: number | null;
  };


  /** Location chain from the top level down (location-ancestor-chain-checklist.md). */
  locationAncestors: import("./location.js").LocationAncestor[];

  /** Other logged locations near this package's location. */
  nearbyLocations: import("./location.js").NearbyLocation[];

  startingPrice: number | null;
  currency: string | null;

  /** Every open departure, or those of the asked `months`. */
  schedules: PublicPackageSchedule[];
  /** The month to ask GET /public/{id}/departures for next; null when all are here. */
  nextFrom: string | null;

  /** False while the team has no member qualified for this trek. */
  takingBookings: boolean;
  bookingBlockReason: string | null;
};

export type LocationPackagesQuery = z.infer<
  typeof LocationPackagesQuerySchema
>;

export type UpcomingDeparturesQuery =
  z.infer<typeof UpcomingDeparturesQuerySchema>;


  export type IndividualPackageCreationContext = {
  type: "INDIVIDUAL";
  teamId: null;
  name: string | null;
  logoUrl: string | null;
  /** null for staff (ADMIN), who may build on every trek. */
  vendorType: string | null;
  maxDifficulty: string;
};

export type TeamPackageCreationContext = {
  type: "TEAM";
  teamId: string;
  name: string;
  logoUrl: string | null;
  highestVendorType: string;
  maxDifficulty: string;
};

export type PackageCreationContext =
  | IndividualPackageCreationContext
  | TeamPackageCreationContext;
  

  export type CompletePackageScheduleResponse = {
  schedule: {
    id: string;
    packageId: string;
    status: "COMPLETED";
    startDate: Date;
    endDate: Date;
    updatedAt: Date;
  };
  completedBookings: number;
  alreadyCompleted: boolean;
};

/** Public trek-leader details (package-guide-profile-checklist.md). */
export type GuideProfile = {
  /** Verified certificate titles and awarded platform badges. */
  badges: string[];
  /** The onboarding role and an added trek role; empty until the vendor profile is approved. */
  roles: VendorType[];
  /** Shown only when the vendor profile is approved. */
  experienceYears: number | null;
  /** Vendor-written overview; shown only when the vendor profile is approved. */
  bio: string | null;
  /** Average across all reviews of the guide's published packages; null without reviews. */
  rating: number | null;
  reviewCount: number;
  /** Highest-rated recent review comment of at least 40 characters. */
  quote: string | null;
};
