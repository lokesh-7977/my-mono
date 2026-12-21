import type { Difficulty } from "../master-trek/master-trek.types";

/** Numbered days, or timed stops through one day. Fixed once the itinerary is saved. */
export type ItineraryType = "MULTI_DAY" | "SINGLE_DAY";

export type PackageStatus = "DRAFT" | "PUBLISHED" | "INACTIVE" | "CANCELLED";

/**
 * GET /api/package/creation-contexts: who the vendor can create a package as (themselves, or
 * a team they belong to) and the hardest trek each may offer.
 */
export type PackageCreationContext =
  | { type: "INDIVIDUAL"; teamId: null; name: string | null; logoUrl: string | null; vendorType: string; maxDifficulty: Difficulty }
  | { type: "TEAM"; teamId: string; name: string; logoUrl: string | null; highestVendorType: string; maxDifficulty: Difficulty };

/** Who can join a package. ADULTS_AND_CHILDREN has a minimum and maximum child age. */
export type Participants = "ADULTS_ONLY" | "ADULTS_AND_CHILDREN" | "ALL_AGES";

/** Body of PATCH /api/package/{id}/basics (any subset). */
export interface UpdatePackageBasicsInput {
  title?: string;
  description?: string;
  locationId?: string;
  distanceKm?: number;
  /** Uploaded image URLs (purpose PACKAGE_GALLERY). */
  galleryImages?: string[];
}

/** GET /api/package/{id}: the package as its editors see it. Saves merge their response into the cached copy. */
export interface PackageDraft {
  id: string;
  masterTrekId: string;
  masterTrek: {
    id: string;
    name: string;
    difficulty: Difficulty;
    durationDays: number;
    distanceKm: number | null;
    /** Metres. */
    maxAltitude: number | null;
    locationId: string;
    coverImageUrl: string | null;
  };
  title: string | null;
  description: string | null;
  locationId: string | null;
  location: { id: string; name: string; type: string } | null;
  difficulty: Difficulty | null;
  durationDays: number | null;
  /** Single-day packages: shown instead of days. */
  durationHours: number | null;
  distanceKm: number | null;
  galleryImages: string[];
  inclusions: string[];
  exclusions: string[];
  packingList: string[];
  highlights: string[];
  fitnessAndExperienceRequirement: string | null;
  /** Estimates that prefill each departure: rupees per trekker, and trekkers. */
  defaultPrice: number | null;
  defaultGroupSize: number | null;
  participants: Participants;
  /** Years, both included. */
  minChildAge?: number | null;
  maxChildAge?: number | null;
  /** Instead of defaultPrice when children pay differently; a child price of 0 is free. */
  defaultAdultPrice?: number | null;
  defaultChildPrice?: number | null;
  /** The route the itinerary started from; null when the vendor made their own. */
  routeId: string | null;
  itineraryType: ItineraryType;
  itineraryDays: Array<ItineraryDay & { id: string }>;
  status: PackageStatus;
}

/** Filters of GET /api/package/my-activities: the vendor's own packages (not a team's), newest first. */
export interface MyActivitiesQuery {
  /** Matches the package name or its place. */
  search?: string;
  state?: ActivityState;
  page: number;
  limit: number;
}

export interface MyActivity {
  id: string;
  title: string | null;
  status: PackageStatus;
  /** Worked out by the API, as the filter uses it. */
  state: ActivityState;
  /** False for a team package without a qualified guide; the reason says what is missing. */
  takingBookings: boolean;
  bookingBlockReason: string | null;
  /** The first gallery photo, else the trek's cover. */
  coverImageUrl: string | null;
  location: { id: string; name: string } | null;
  distanceKm: number | null;
  /** Metres, the trek's. */
  maxAltitude: number | null;
  durationDays: number | null;
  /** Single-day packages: shown instead of days. */
  durationHours: number | null;
  /** The next departure, if any. */
  nextSchedule: { id: string; startDate: string; endDate: string; maxParticipants: number; availableSeats: number } | null;
}

/**
 * How a listed package stands for the vendor. ACTIVE: trekkers can book it. INACTIVE: published
 * without a bookable departure, or taken offline. CLOSED: closed for good.
 */
export type ActivityState = "ACTIVE" | "INACTIVE" | "DRAFT" | "CLOSED";

export interface MyActivitiesPage {
  items: MyActivity[];
  pagination: { page: number; limit: number; total: number; totalPages: number; hasNextPage: boolean };
}

/** Body of PATCH /api/package/{id}/inclusions (any subset; arrays replace the stored lists). */
export interface UpdatePackageInclusionsInput {
  inclusions?: string[];
  exclusions?: string[];
  packingList?: string[];
  highlights?: string[];
  fitnessAndExperienceRequirement?: string;
  /** null clears them. */
  defaultPrice?: number | null;
  defaultGroupSize?: number | null;
  participants?: Participants;
  /** Years, both included. */
  minChildAge?: number | null;
  maxChildAge?: number | null;
  defaultAdultPrice?: number | null;
  defaultChildPrice?: number | null;
}

/** One of the master trek's routes (GET /api/package/{id}/routes): a template the vendor can start from. */
export interface PackageRoute {
  id: string;
  name: string;
  description: string | null;
  distanceKm: number | null;
  startPoint: string | null;
  endPoint: string | null;
  isPopular: boolean;
}

/** A day as the API takes it. Altitude in metres. */
export interface ItineraryDayInput {
  /** The day, or the stop's order on a single-day trek. */
  dayNumber: number;
  /** "HH:MM", single-day stops only (required there, refused on multi-day). */
  time?: string;
  title: string;
  description: string;
  startLocation: string;
  endLocation: string;
  distanceKm: number;
  duration: string;
  altitude: number;
  imageUrls: string[];
}

/** A day of a route template, or of the package (with its id). */
export interface ItineraryDay {
  id?: string;
  dayNumber: number;
  time?: string | null;
  title: string;
  description: string | null;
  startLocation: string | null;
  endLocation: string | null;
  distanceKm: number | null;
  duration: string | null;
  altitude: number | null;
  imageUrls: string[];
}

/** GET /api/package/{id}/itinerary/{routeId}: the route's template days. */
export interface RouteTemplate {
  routeId: string;
  routeName: string;
  itineraryType: ItineraryType;
  days: ItineraryDay[];
}

/** The package's saved itinerary: the template it started from (if any) and its days, by day number. */
export interface PackageItinerary {
  routeId: string | null;
  itineraryType: ItineraryType;
  days: Array<ItineraryDay & { id: string }>;
}

/** Where a departure stands, worked out by the API from its dates, status and seats. NEW: not open for booking yet. */
export type DepartureState = "NEW" | "AVAILABLE" | "SOLD_OUT" | "CLOSED" | "COMPLETED" | "CANCELLED";

/** A departure of a package (GET /api/package/{id}/schedules). Prices in rupees: one price, or adult and child. */
export interface Departure {
  id: string;
  startDate: string;
  endDate: string;
  price: number | null;
  adultPrice: number | null;
  childPrice: number | null;
  maxParticipants: number;
  /** Goes down when a booking is paid; unpaid bookings hold no seats. */
  availableSeats: number;
  status: "DRAFT" | "OPEN" | "CLOSED" | "CANCELLED" | "COMPLETED";
  displayStatus: DepartureState;
}

/** Body of PATCH /api/package/{id}/schedules/{scheduleId}. A new group size moves the seats left by the same amount; it can't go below the booked seats. */
export type DepartureUpdate = Partial<Pick<Departure, "price" | "adultPrice" | "childPrice" | "maxParticipants">>;

/** Body of POST /api/package/{id}/schedules: one price, or an adult and a child price. */
export interface NewDeparture {
  startDate: string;
  endDate: string;
  price?: number;
  adultPrice?: number;
  childPrice?: number;
  maxParticipants: number;
}

/** GET /api/vendor/bookings: totals for the filtered packages, and a page of bookings. */
export interface PackageBookingsPage {
  summary: { totalBookings: number; pendingBookings: number; confirmedRevenue: number; upcomingTreks: number };
  bookings: Array<{ bookingId: string; schedule: { id: string } }>;
  nextCursor: string | null;
  hasNextPage: boolean;
}
