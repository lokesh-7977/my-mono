/**
 * Request contract from apps/docs/Scoutripper_Api_Report.md field tables.
 * Each entry: schema, field name, required per report.
 */
import { describe, expect, it } from "vitest";
import type { z } from "@hono/zod-openapi";
import { LocationIdParamSchema } from "./location.validator.js";
import {
  CreateUserCertificationSchema,
  CreateVendorProfileSchema,
  UpdateOnboardingProfileSchema,
} from "./onboarding.validator.js";
import {
  SearchTeamVendorQuerySchema,
  TeamBookingsQuerySchema,
  UpdateTeamSchema,
} from "./team.validator.js";
import {
  BulkCancelPackageSchedulesSchema,
  CancelPackageScheduleSchema,
  PackageItineraryDaySchema,
} from "./package.validator.js";
import { CreateBookingSchema } from "./booking.validator.js";
import { CreatePaymentOrderSchema } from "./payment.validator.js";
import { CreateReviewSchema, ReviewPaginationQuerySchema } from "./review.validator.js";
import { CreateMasterTrekSchema } from "./master-trek.validator.js";

type Shape = Record<string, z.ZodType>;
const shapeOf = (schema: unknown): Shape =>
  (schema as { shape: Shape }).shape;

const req = (...names: string[]) => names.map((n) => [n, true] as const);
const opt = (...names: string[]) => names.map((n) => [n, false] as const);

const CONTRACT: Array<[string, unknown, ReadonlyArray<readonly [string, boolean]>, string[]?]> = [
  ["#5/#6 location id param", LocationIdParamSchema, req("id")],
  [
    "#16 onboarding profile",
    UpdateOnboardingProfileSchema,
    // city/state/country are derived from locationId: onboarding-profile-checklist.md §4.
    [...req("firstName", "lastName"), ...opt("phone", "bio", "avatarUrl", "avatarMediaId", "address", "locationId", "pinCode")],
    ["city", "state", "country"],
  ],
  [
    "#17 vendor profile",
    CreateVendorProfileSchema,
    // experienceYears optional: onboarding-profile-checklist.md §4.
    [...req("vendorType"), ...opt("experienceYears", "companyName", "website", "bio")],
  ],
  [
    "#21 certification",
    CreateUserCertificationSchema,
    // certificateNumber optional, documentType added: onboarding-profile-checklist.md §6.
    // The document (certificateUrl or certificateMediaId) and the issue date
    // (issuedAt or issueYear) are each required as one of two fields, enforced by a refinement.
    [
      ...req("documentType", "title", "issuingOrganization"),
      ...opt("certificateUrl", "certificateMediaId", "issuedAt", "issueYear", "certificateNumber", "expiresAt"),
    ],
  ],
  ["#28 team vendor search", SearchTeamVendorQuerySchema, opt("q", "search", "limit", "cursor")],
  [
    "#36 team update",
    UpdateTeamSchema,
    opt("name", "description", "contactEmail", "contactPhone", "websiteUrl", "locationId", "logoMediaId", "logoUrl"),
    ["city", "state", "country"],
  ],
  [
    "#39 team bookings query",
    TeamBookingsQuerySchema,
    opt("page", "limit", "status", "dateFrom", "dateTo", "cursor", "search"),
    ["packageId"],
  ],
  [
    "#47 itinerary day",
    PackageItineraryDaySchema,
    // Start, end and duration optional; images as imageUrls or imageMediaIds (package-create-checklist.md §6).
    [
      ...req("dayNumber", "title", "description", "distanceKm", "altitude"),
      ...opt("startLocation", "endLocation", "duration", "imageUrls", "imageMediaIds"),
    ],
  ],
  ["#52 schedule cancel", CancelPackageScheduleSchema, req("reason"), ["cancellationReason"]],
  ["#53 schedule bulk-cancel", BulkCancelPackageSchedulesSchema, req("scheduleIds", "reason"), ["cancellationReason"]],
  ["#65 booking create", CreateBookingSchema, req("scheduleId", "adultCount", "childCount")],
  ["#70 payment order", CreatePaymentOrderSchema, req("bookingId", "amountType"), ["paymentType"]],
  [
    "#74 review create",
    CreateReviewSchema,
    [...req("bookingId", "rating", "guideExpertise", "safetyProtocols", "logisticsAndCare", "sustainableImpact", "title", "comment"), ...opt("imageUrls")],
  ],
  ["#77 package reviews query", ReviewPaginationQuerySchema, opt("page", "limit", "rating", "cursor", "search")],
  [
    "#7 master trek create",
    CreateMasterTrekSchema,
    [
      ...req(
        "name", "shortDescription", "description", "difficulty", "durationDays", "maxAltitude",
        "distanceKm", "distinctRoutes", "locationId", "latitude", "longitude", "bestSeason",
        "beginnerFriendly", "overview", "howToReach", "fitnessInfo", "safetyInfo", "permitInfo",
        "sustainabilityInfo", "status", "activities", "routes",
        "faqs",
      ),
      // Cover and gallery as URLs or staff media ids (admin-access-checklist.md §8);
      // a cover is required on create by the service.
      ...opt("tagline", "videoUrl", "coverImageUrl", "coverImageMediaId", "galleryImages", "galleryMediaIds"),
    ],
  ],
];

describe.each(CONTRACT)("%s", (_label, schema, fields, absent = []) => {
  const shape = shapeOf(schema);

  it.each(fields.map(([name, required]) => [name, required]))(
    "field %s exists with required=%s",
    (name, required) => {
      expect(shape, `missing field ${name}`).toHaveProperty(name as string);
      expect(shape[name as string]!.safeParse(undefined).success).toBe(!required);
    },
  );

  if (absent.length) {
    it(`does not accept legacy fields ${absent.join(", ")}`, () => {
      for (const name of absent) expect(shape).not.toHaveProperty(name);
    });
  }
});

describe("value rules from the report", () => {
  it("#28 q needs at least 2 characters", () => {
    expect(SearchTeamVendorQuerySchema.safeParse({ q: "a" }).success).toBe(false);
    expect(SearchTeamVendorQuerySchema.safeParse({ q: "ay" }).success).toBe(true);
  });

  it("#52 reason is 5-500 characters", () => {
    expect(CancelPackageScheduleSchema.safeParse({ reason: "rain" }).success).toBe(false);
    expect(CancelPackageScheduleSchema.safeParse({ reason: "x".repeat(501) }).success).toBe(false);
    expect(CancelPackageScheduleSchema.safeParse({ reason: "Heavy snowfall" }).success).toBe(true);
  });

  it("#70 amountType is FULL or PARTIAL", () => {
    const base = { bookingId: "0193a8f2-6c1e-7b3a-9f10-1f2e3d4c5b6a" };
    expect(CreatePaymentOrderSchema.safeParse({ ...base, amountType: "FULL" }).success).toBe(true);
    expect(CreatePaymentOrderSchema.safeParse({ ...base, amountType: "PARTIAL" }).success).toBe(true);
    expect(CreatePaymentOrderSchema.safeParse({ ...base, amountType: "DEPOSIT" }).success).toBe(false);
  });

  it("#39 limit is 1-20", () => {
    expect(TeamBookingsQuerySchema.safeParse({ limit: "21" }).success).toBe(false);
    expect(TeamBookingsQuerySchema.safeParse({ limit: "20", page: "2" }).success).toBe(true);
  });

  it("#36 contactEmail must be an email and websiteUrl a URL", () => {
    expect(UpdateTeamSchema.safeParse({ contactEmail: "nope" }).success).toBe(false);
    expect(UpdateTeamSchema.safeParse({ websiteUrl: "nope" }).success).toBe(false);
    expect(
      UpdateTeamSchema.safeParse({ contactEmail: "a@b.co", websiteUrl: "https://x.co" }).success,
    ).toBe(true);
  });

  it("#17 website must be a URL and experienceYears a non-negative integer", () => {
    const base = { vendorType: "TREK_LEADER", experienceYears: 3 };
    expect(CreateVendorProfileSchema.safeParse(base).success).toBe(true);
    expect(CreateVendorProfileSchema.safeParse({ ...base, website: "nope" }).success).toBe(false);
    expect(CreateVendorProfileSchema.safeParse({ ...base, experienceYears: -1 }).success).toBe(false);
  });
});
