import type { ItineraryType } from "@mono/database";
import type z from "zod";
import type { VendorBookingsQuerySchema } from "../validators/vendor.validator.js";


export type VendorPublicProfileResponse = {
  id: string;
  name: string | null;
  avatarUrl: string | null;
  bio: string | null;

  location: {
    city: string | null;
    state: string | null;
    country: string | null;
  };

  languages: { code: string; name: string }[];

  professionalInfo: {
    vendorType: string | null;
    /** Trek role added by an approved upgrade, next to the onboarding role. */
    trekRole: string | null;
    experienceYears: number | null;
    treksLed: number | null;
    regionsWorkedIn: string[];
  };

  experiences: {
  id: string;

  description: string;
  imageUrls: string[];

  trekName: string | null;
  difficulty: string | null;
  roleDuringTrek: string | null;
  completedAt: Date | null;
  duration: number | null;
  altitude: number | null;
  proofUrl: string | null;

  verificationStatus: string;

  source: "SELF_SUBMITTED" | "PLATFORM";
  packageId: string | null;
  scheduleId: string | null;
}[];

  certifications: {
    id: string;
    title: string;
    issuingOrganization: string;
    issuedAt: Date | null;
    expiresAt: Date | null;
  }[];

  badges: {
    id: string;
    name: string;
    description: string | null;
    iconUrl: string | null;
  }[];

  /** Up to 6 published public packages, ready for package cards. */
  packages: {
    id: string;
    title: string | null;
    description: string | null;
    galleryImages: string[];
    durationDays: number | null;
    durationHours: number | null;
    itineraryType: ItineraryType;
    distanceKm: number | null;
    difficulty: string | null;
    trek: { name: string; slug: string; maxAltitude: number | null };
    /** Lowest price across open, upcoming departures; null when none are open. */
    startingPrice: number | null;
    currency: string | null;
    takingBookings: boolean;
    bookingBlockReason: string | null;
  }[];
};



  export type VendorDashboardStats = {
  totalEarnings: number;
  activeTreks: number;
  pendingBookings: number;
  totalTrekkers: number;
};

export type VendorRevenueTrendItem = {
  period: string;
  revenue: number;
};

export type VendorPendingBookingItem = {
  bookingId: string;
  trekker: {
    id: string;
    name: string | null;
    avatarUrl: string | null;
  };
  package: {
    id: string;
    title: string | null;
  };
  participantCount: number;
  totalAmount: number;
  currency: string;
  bookingStatus: string;
  bookedAt: Date;
};

export type VendorActiveTrekItem = {
  scheduleId: string;
  package: {
    id: string;
    title: string | null;
    galleryImages: string[];
  };
  startDate: Date;
  endDate: Date;
  bookedSeats: number;
  availableSeats: number;
  maxParticipants: number;
  status: string;
};

export type VendorDashboardResponse = {
  stats: VendorDashboardStats;
  revenueTrend: VendorRevenueTrendItem[];
  pendingBookings: VendorPendingBookingItem[];
  activeTreks: VendorActiveTrekItem[];
};


export type VendorBookingListItem = {
  bookingId: string;
  trekker: {
    id: string;
    name: string | null;
    avatarUrl: string | null;
  };
  package: {
    id: string;
    title: string | null;
  };
  schedule: {
    id: string;
    startDate: Date;
    endDate: Date;
  };
  adultCount: number;
  childCount: number;
  childAges: number[];
  participantCount: number;
  totalAmount: number;
  currency: string;
  status: string;
  bookedAt: Date;
};

export type VendorBookingsSummary = {
  totalBookings: number;
  pendingBookings: number;
  revenueLast30Days: number;
  revenueChangePercent: number | null;
  confirmedRevenue: number;
  upcomingTreks: number;
};

export type VendorBookingsResponse = {
  summary: VendorBookingsSummary;
  bookings: VendorBookingListItem[];
  nextCursor: string | null;
  hasNextPage: boolean;
};

export type VendorDashboardRepositoryData = {
  successfulPayments: {
    amountPaise: number;
    paidAt: Date | null;
  }[];
  confirmedBookingParticipants: {
    adultCount: number;
    childCount: number;
  }[];
  pendingBookingsCount: number;
  activeTreksCount: number;
  pendingBookings: VendorPendingBookingItem[];
  activeTreks: VendorActiveTrekItem[];
};

export type VendorBookingsRepositoryData = {
  bookings: VendorBookingListItem[];
  totalBookings: number;
  pendingBookings: number;
  revenueLast30Days: number;
  revenueChangePercent: number | null;
  confirmedRevenue: number;
  upcomingTreks: number;
};

export type VendorBookingsQuery = z.infer<
  typeof VendorBookingsQuerySchema
>;
