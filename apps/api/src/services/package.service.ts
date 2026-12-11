import { tablePage, type TableQuery } from "../utils/table-page.js";
import { cursorPage } from "../utils/cursor-page.js";
import { getBookingCounts } from "./booking-stats.service.js";
import {
  mostPopularPackageIds,
  resolvePackageTags,
  tagFactsFor,
  type StoredTag,
} from "./package-tags.service.js";
import { getGuideProfileService } from "./guide-profile.service.js";
import { getLocationContextService } from "./location.service.js";
import type { Difficulty, ItineraryType } from "@mono/database";
import { itineraryProblems } from "../utils/itinerary-type.js";
import {
  addPackageItineraryDay,
  bulkCancelPackageSchedules,
  cancelPackageSchedule,
  completePackageScheduleAndBookings,
  countPackageItineraryDays,
  createPackage,
  createPackageItinerary,
  createPackageSchedule,
  deactivatePackage,
  deletePackageItineraryDay,
  findLocationAndDescendantIds,
  findMasterTrekById,
  findMasterTrekItinerary,
  findMasterTrekRoutes,
  findMasterTrekRouteImageUrls,
  findPackageById,
  findPackageForOwner,
  findPackageForPublish,
  findPackageItineraryImageUrls,
  findPackageItineraryItems,
  syncPackageDurationDays,
  findPackageItineraryDay,
  findPackageItineraryDayByNumber,
  findPackageScheduleById,
  findPackageScheduleForCompletion,
  findPackageSchedules,
  findPackageSchedulesByIds,
  findPublicPackageDetail,
  findPublicPackagesByLocationIds,
  findRouteForMasterTrek,
  findUpcomingDepartures,
  findVendorPackages,
  getVendorActiveTeamsForPackageCreation,
  getVendorPackageCreationProfile,
  openPackageSchedule,
  publishPackage,
  searchPublicPackages,
  updatePackageBasics,
  updatePackageInclusions,
  updatePackageItineraryDay,
  updatePackageSchedule,
  updatePackageScheduleType,
} from "../repositories/package.repository.js";
import type { UpcomingDeparturesQuery, AddPackageItineraryDayInput, AddPackageItineraryDayResponse, BulkCancelPackageSchedulesInput, BulkCancelPackageSchedulesResponse, CancelPackageScheduleInput, CancelPackageScheduleResponse, CompletePackageScheduleResponse, CreatePackageInput, CreatePackageItineraryInput, CreatePackageItineraryResponse, CreatePackageResponse, CreatePackageScheduleInput, CreatePackageScheduleResponse, DeactivatePackageResponse, DeletePackageItineraryDayResponse, GetMyActivitiesQuery, GetMyActivitiesResponse, GetPackageItineraryResponse, GetPackageRoutesResponse, GetPackageSchedulesResponse, LocationPackagesQuery, OpenPackageScheduleResponse, PackageCreationContext, PackageOwnerResponse, PackageScheduleDisplayStatus, PublicPackageDetail, PublicPackageSearchItem, PublishPackageResponse, SearchPackagesQuery, SearchPackagesResponse, UpdatePackageBasicsInput, UpdatePackageBasicsResponse, UpdatePackageInclusionsInput, UpdatePackageInclusionsResponse, UpdatePackageItineraryDayInput, UpdatePackageItineraryDayResponse, UpdatePackageScheduleInput, UpdatePackageScheduleResponse, UpdatePackageScheduleTypeInput, UpdatePackageScheduleTypeResponse } from "../types/package.js";
import { CustomError } from "../utils/custom-error.js";
import { toRupees } from "../utils/money.js";
import { resolveImageField } from "./media-ownership.service.js";
import { assertCanEditPackage } from "./package-access.service.js";
import {
  ADMIN_MAX_DIFFICULTY,
  reaches,
  teamMaxDifficulty,
  trekMaxDifficulty,
} from "../utils/vendor-capability.js";
import { findLocationByIdRepo } from "../repositories/location.repository.js";
import { findLocationById } from "../repositories/master-trek.repository.js";
import { findTeamLevelMemberTypes, findTeamMember } from "../repositories/team.repository.js";
import { findById as findUser } from "../repositories/auth.repository.js";

const findUserRole = async (userId: string) => (await findUser(userId))?.role ?? null;

/** Gallery photos a package needs before it can be published. */
export const MIN_GALLERY_IMAGES = 5;

/** Inclusions-step fields publish requires, matching the vendor portal's required fields. */
const missingForPublish = (pkg: {
  galleryImages: string[];
  inclusions: string[];
  exclusions: string[];
  packingList: string[];
  fitnessAndExperienceRequirement: string | null;
}): string[] => [
  ...(pkg.galleryImages.length < MIN_GALLERY_IMAGES ? [`at least ${MIN_GALLERY_IMAGES} gallery photos`] : []),
  ...(pkg.inclusions.length === 0 && pkg.exclusions.length === 0 ? ["inclusions or exclusions"] : []),
  ...(pkg.packingList.length === 0 ? ["packing list"] : []),
  ...(!pkg.fitnessAndExperienceRequirement?.trim() ? ["fitness and experience requirement"] : []),
];

/** 400 unless the items fit the itinerary type (timed stops for single-day). */
const assertItinerary = (type: ItineraryType, items: Array<{ dayNumber: number; time?: string | null }>) => {
  const problems = itineraryProblems(type, items);

  if (problems.length > 0) {
    throw new CustomError(problems.join("; "), 400);
  }
};

/** Photos an itinerary day may reuse: the package's own and its trek's route templates. */
const itineraryImagesOnRecord = async (pkg: { id: string; masterTrekId: string }) => [
  ...(await findPackageItineraryImageUrls(pkg.id)),
  ...(await findMasterTrekRouteImageUrls(pkg.masterTrekId)),
];

const resolveItineraryImages = async (
  userId: string,
  day: { imageUrls?: string[]; imageMediaIds?: string[] },
  reusable: string[],
): Promise<string[]> =>
  (await resolveImageField(
    userId,
    { urls: day.imageUrls, mediaIds: day.imageMediaIds },
    "ITINERARY_IMAGE",
    reusable,
  )) ?? [];

/**
 * GET /api/package/{id}: a draft (or published package) as its editors see
 * it, so the vendor portal can resume the wizard (package-create-checklist.md Â§1).
 */
export const getPackageForOwnerService = async (
  userId: string,
  packageId: string,
): Promise<PackageOwnerResponse> => {
  const pkg = await findPackageForOwner(packageId);

  if (!pkg) {
    throw new CustomError("Package not found", 404);
  }

  await assertCanEditPackage(userId, pkg, "You are not authorized to access this package");

  const { defaultPricePaise, _count, masterTrek, route, ...rest } = pkg;

  return {
    ...rest,
    // Always the trek's difficulty (Â§2).
    difficulty: masterTrek.difficulty,
    masterTrek,
    route,
    defaultPrice: toRupees(defaultPricePaise),
    scheduleCount: _count.schedules,
    missingForPublish: missingForPublish(pkg),
  };
};

const TREK_ROLES_ONLY =
  "Trek packages are for Local Trail Guides, Trek Leaders and Mountaineers";

export const createPackageService = async (
  userId: string,
  data: CreatePackageInput,
): Promise<CreatePackageResponse> => {
  const masterTrek =
    await findMasterTrekById(data.masterTrekId);

  if (!masterTrek) {
    throw new CustomError(
      "Master trek not found",
      404,
    );
  }

  if (!masterTrek.difficulty) {
    throw new CustomError(
      "Master trek difficulty is not defined",
      400,
    );
  }

  const creator = await getVendorPackageCreationProfile(userId);
  const isAdmin = creator?.role === "ADMIN";

  // INDIVIDUAL PACKAGE
  if (!data.teamId) {
    // Staff build packages on any trek, owned by themselves
    // (trek-access-checklist.md Â§2).
    if (isAdmin) {
      return createPackage(userId, data, masterTrek);
    }

    const vendorProfile = creator?.vendorProfile;

    if (
      !vendorProfile ||
      vendorProfile.verificationStatus !== "APPROVED" ||
      !vendorProfile.vendorType
    ) {
      throw new CustomError(
        "Approved vendor profile is required",
        403,
      );
    }

    // Access follows the approved role, not certificates added later (Â§1, Â§4).
    const maxDifficulty = trekMaxDifficulty(vendorProfile.vendorType);

    if (!maxDifficulty) {
      throw new CustomError(TREK_ROLES_ONLY, 403);
    }

    if (!reaches(maxDifficulty, masterTrek.difficulty)) {
      throw new CustomError(
        `Your vendor profile can create packages up to ${maxDifficulty} difficulty`,
        403,
      );
    }

    return createPackage(
      userId,
      data,
      masterTrek,
    );
  }

  // TEAM PACKAGE
  const memberships =
    await getVendorActiveTeamsForPackageCreation(
      userId,
    );

  const selectedMembership =
    memberships.find(
      (membership) =>
        membership.team.id === data.teamId,
    );

  if (!selectedMembership) {
    throw new CustomError(
      "You are not an active member of this team",
      403,
    );
  }

  if (!isAdmin) {
    // A team reaches its best trek-role member's level; experience-role
    // members don't count (trek-access-checklist.md Â§1).
    const level = teamMaxDifficulty(
      selectedMembership.team.members.map((member) => member.user.vendorProfile?.vendorType),
    );

    if (!level) {
      throw new CustomError(
        `This team has no approved trek-role member. ${TREK_ROLES_ONLY}.`,
        403,
      );
    }

    if (!reaches(level.maxDifficulty, masterTrek.difficulty)) {
      throw new CustomError(
        `This team can create packages up to ${level.maxDifficulty} difficulty`,
        403,
      );
    }
  }

  return createPackage(
    userId,
    data,
    masterTrek,
  );
};


export const updatePackageBasicsService = async (
  userId: string,
  packageId: string,
  data: UpdatePackageBasicsInput,
): Promise<UpdatePackageBasicsResponse> => {

  const existingPackage = await findPackageById(packageId);

  if (!existingPackage) {
    throw new CustomError("Package not found", 404);
  }

  await assertCanEditPackage(userId, existingPackage, "You are not authorized to update this package");

  if (data.locationId !== undefined) {
    const location = await findLocationByIdRepo(data.locationId);

    if (!location) {
      throw new CustomError("Location not found", 404);
    }
  }

  const { galleryMediaIds, galleryImages, ...basics } = data;
  let gallery: string[] | undefined;

  if (galleryImages !== undefined || galleryMediaIds !== undefined) {
    // New photos must be the vendor's own confirmed uploads; photos already on
    // the package or on its master trek (staff uploads) may be kept or reused.
    const trek = await findMasterTrekById(existingPackage.masterTrekId);
    gallery = await resolveImageField(
      userId,
      { urls: galleryImages, mediaIds: galleryMediaIds },
      "PACKAGE_GALLERY",
      [...existingPackage.galleryImages, ...(trek?.galleryImages ?? []), trek?.coverImageUrl],
    );
  }

  return updatePackageBasics(packageId, {
    ...basics,
    ...(gallery !== undefined && { galleryImages: gallery }),
  });
};

export const getPackageItineraryService = async (
  userId: string,
  packageId: string,
  routeId: string,
): Promise<GetPackageItineraryResponse> => {
  const existingPackage =
    await findPackageById(packageId);

  if (!existingPackage) {
    throw new CustomError(
      "Package not found",
      404,
    );
  }

  await assertCanEditPackage(userId, existingPackage, "You are not authorized to access this package");

  const route = await findMasterTrekItinerary(
    existingPackage.masterTrekId,
    routeId,
  );

  if (!route) {
    throw new CustomError(
      "Trek route not found for this package",
      404,
    );
  }

  return {
    routeId: route.id,
    routeName: route.name,
    itineraryType: route.itineraryType,
    days: route.itineraryDays,
  };
};

export const getPackageRoutesService = async (
  userId: string,
  packageId: string,
  query: TableQuery,
): Promise<GetPackageRoutesResponse> => {
  const existingPackage =
    await findPackageById(packageId);

  if (!existingPackage) {
    throw new CustomError(
      "Package not found",
      404,
    );
  }

  await assertCanEditPackage(userId, existingPackage, "You are not authorized to access this package");

  const routes = await findMasterTrekRoutes(
    existingPackage.masterTrekId,
    query,
  );

  return routes;
};

export const createPackageItineraryService = async (
  userId: string,
  packageId: string,
  input: CreatePackageItineraryInput,
): Promise<CreatePackageItineraryResponse> => {
  const existingPackage =
    await findPackageById(packageId);

  if (!existingPackage) {
    throw new CustomError(
      "Package not found",
      404,
    );
  }

  await assertCanEditPackage(userId, existingPackage, "You are not authorized to update this package");

  // The route is an optional template (package-create-checklist.md Â§5): the
  // days are the vendor's own and are never compared with it.
  const route = input.routeId
    ? await findRouteForMasterTrek(input.routeId, existingPackage.masterTrekId)
    : null;

  if (input.routeId && !route) {
    throw new CustomError(
      "Invalid route for this package",
      400,
    );
  }

  const existingDays =
    await countPackageItineraryDays(packageId);

  if (existingDays > 0) {
    throw new CustomError(
      "Package itinerary already exists",
      409,
    );
  }

  // Prefill ascent/descent from the route template; keep anything the vendor
  // already set (package-ascent-descent-stats-checklist.md Â§4.2).
  const stats: Record<string, number | string> = {};
  for (const key of ["ascentDistanceKm", "ascentTime", "descentDistanceKm", "descentTime"] as const) {
    if (!route) break;
    const fromRoute = (route as Record<string, unknown>)[key];
    const current = (existingPackage as Record<string, unknown>)[key];
    if ((current === null || current === undefined) && fromRoute !== null && fromRoute !== undefined) {
      stats[key] = fromRoute as number | string;
    }
  }


  // The package's own type: as sent, else the route's, else multi-day. It may
  // differ from the route's (package-create-checklist.md §4).
  const itineraryType: ItineraryType = input.itineraryType ?? route?.itineraryType ?? "MULTI_DAY";
  assertItinerary(itineraryType, input.days);

  const reusable = await itineraryImagesOnRecord(existingPackage);
  const days = [];

  for (const day of input.days) {
    days.push({ ...day, imageUrls: await resolveItineraryImages(userId, day, reusable) });
  }

  const result =
    await createPackageItinerary(
      packageId,
      input.routeId,
      itineraryType,
      days,
      stats,
    );

  if (!result) {
    throw new CustomError(
      "Failed to create package itinerary",
      500,
    );
  }

  return {
    packageId: result.id,
    routeId: result.routeId,
    itineraryType,
    days: result.itineraryDays,
  };
};

export const updatePackageItineraryDayService = async (
  userId: string,
  packageId: string,
  dayId: string,
  input: UpdatePackageItineraryDayInput,
): Promise<UpdatePackageItineraryDayResponse> => {
  const existingPackage =
    await findPackageById(packageId);

  if (!existingPackage) {
    throw new CustomError(
      "Package not found",
      404,
    );
  }

  await assertCanEditPackage(userId, existingPackage, "You are not authorized to update this package");

  const existingDay =
    await findPackageItineraryDay(
      packageId,
      dayId,
    );

  if (!existingDay) {
    throw new CustomError(
      "Package itinerary day not found",
      404,
    );
  }

  if (input.dayNumber !== undefined) {
    const sameNumber = await findPackageItineraryDayByNumber(
      packageId,
      input.dayNumber,
    );

    if (sameNumber && sameNumber.id !== dayId) {
      throw new CustomError(
        `Day ${input.dayNumber} already exists`,
        409,
      );
    }
  }

  if (input.dayNumber !== undefined || input.time !== undefined) {
    const items = await findPackageItineraryItems(packageId);
    assertItinerary(existingPackage.itineraryType, items.map((item) =>
      item.id === dayId
        ? { dayNumber: input.dayNumber ?? item.dayNumber, time: input.time ?? item.time }
        : item));
  }

  const imageUrls = input.imageUrls !== undefined || input.imageMediaIds !== undefined
    ? await resolveItineraryImages(userId, input, await itineraryImagesOnRecord(existingPackage))
    : undefined;

  return updatePackageItineraryDay(
    dayId,
    { ...input, imageUrls },
  );
};

export const deletePackageItineraryDayService = async (
  userId: string,
  packageId: string,
  dayId: string,
): Promise<DeletePackageItineraryDayResponse> => {
  const existingPackage =
    await findPackageById(packageId);

  if (!existingPackage) {
    throw new CustomError(
      "Package not found",
      404,
    );
  }

  await assertCanEditPackage(userId, existingPackage, "You are not authorized to update this package");

  const existingDay =
    await findPackageItineraryDay(
      packageId,
      dayId,
    );

  if (!existingDay) {
    throw new CustomError(
      "Package itinerary day not found",
      404,
    );
  }

  const deleted = await deletePackageItineraryDay(dayId);
  await syncPackageDurationDays(packageId, existingPackage.itineraryType);

  return deleted;
};

export const addPackageItineraryDayService = async (
  userId: string,
  packageId: string,
  input: AddPackageItineraryDayInput,
): Promise<AddPackageItineraryDayResponse> => {

  const existingPackage =
    await findPackageById(packageId);

  if (!existingPackage) {
    throw new CustomError(
      "Package not found",
      404,
    );
  }

  await assertCanEditPackage(userId, existingPackage, "You are not authorized to update this package");

  const existingDay =
    await findPackageItineraryDayByNumber(
      packageId,
      input.dayNumber,
    );

  if (existingDay) {
    throw new CustomError(
      `Day ${input.dayNumber} already exists`,
      409,
    );
  }


  assertItinerary(existingPackage.itineraryType, [
    ...(await findPackageItineraryItems(packageId)),
    { dayNumber: input.dayNumber, time: input.time },
  ]);

  const day = await addPackageItineraryDay(packageId, {
    ...input,
    imageUrls: await resolveItineraryImages(userId, input, await itineraryImagesOnRecord(existingPackage)),
  });
  await syncPackageDurationDays(packageId, existingPackage.itineraryType);

  return day;
};



export const updatePackageInclusionsService = async (
  userId: string,
  packageId: string,
  input: UpdatePackageInclusionsInput,
): Promise<UpdatePackageInclusionsResponse> => {

  const existingPackage =
    await findPackageById(packageId);

  if (!existingPackage) {
    throw new CustomError(
      "Package not found",
      404,
    );
  }

  await assertCanEditPackage(userId, existingPackage, "You are not authorized to update this package");

  const { defaultPricePaise, ...updated } = await updatePackageInclusions(
    packageId,
    input,
  );

  return { ...updated, defaultPrice: toRupees(defaultPricePaise) };
};

export const createPackageScheduleService = async (
  userId: string,
  packageId: string,
  input: CreatePackageScheduleInput,
): Promise<CreatePackageScheduleResponse> => {
  const existingPackage = await findPackageById(packageId);

  if (!existingPackage) {
    throw new CustomError("Package not found", 404);
  }

  await assertCanEditPackage(userId, existingPackage, "You are not authorized to manage this package");

  // Missing price and seats come from the package's defaults
  // (package-create-checklist.md Â§3).
  if (
    input.price === undefined &&
    input.adultPrice === undefined &&
    input.childPrice === undefined &&
    existingPackage.defaultPricePaise !== null
  ) {
    input = { ...input, price: toRupees(existingPackage.defaultPricePaise) };
  }

  if (input.maxParticipants === undefined) {
    if (existingPackage.defaultGroupSize === null) {
      throw new CustomError(
        "Provide maxParticipants, or set the package's default group size",
        400,
      );
    }

    input = { ...input, maxParticipants: existingPackage.defaultGroupSize };
  }

  input = { ...input, minParticipants: input.minParticipants ?? 1 };

const hasSinglePrice = input.price !== undefined;
const hasAdultPrice = input.adultPrice !== undefined;
const hasChildPrice = input.childPrice !== undefined;

if (hasSinglePrice && (hasAdultPrice || hasChildPrice)) {
  throw new CustomError(
    "Use either single price or adult/child prices, not both",
    400,
  );
}

if (!hasSinglePrice && (!hasAdultPrice || !hasChildPrice)) {
  throw new CustomError(
    "Provide either a single price or both adult and child prices",
    400,
  );
}

  if (new Date(input.startDate) < new Date()) {
    throw new CustomError(
      "Start date cannot be in the past",
      400,
    );
  }

  if (input.endDate <= input.startDate) {
    throw new CustomError(
      "End date must be after start date",
      400,
    );
  }

  if (input.minParticipants! > input.maxParticipants!) {
    throw new CustomError(
      "Minimum participants cannot exceed maximum participants",
      400,
    );
  }

  if (
    input.bookingStartDate &&
    input.bookingEndDate &&
    input.bookingEndDate <= input.bookingStartDate
  ) {
    throw new CustomError(
      "Booking end date must be after booking start date",
      400,
    );
  }

  if (input.allowPartialPayment) {
    if (
      !input.depositType ||
      input.depositValue === undefined ||
      input.balanceDueDaysBeforeStart === undefined
    ) {
      throw new CustomError(
        "Deposit type, deposit value, and balance due days are required when partial payment is enabled",
        400,
      );
    }

    if (
      input.depositType === "PERCENTAGE" &&
      input.depositValue >= 100
    ) {
      throw new CustomError(
        "Percentage deposit must be less than 100",
        400,
      );
    }

    if (
      input.bookingStartDate &&
      new Date(
        input.startDate.getTime() -
          input.balanceDueDaysBeforeStart *
            24 *
            60 *
            60 *
            1000,
      ) < input.bookingStartDate
    ) {
      throw new CustomError(
        "Balance due date cannot be before booking start date",
        400,
      );
    }
  }

  return createPackageSchedule(packageId, input);
};


export const getPackageSchedulesService = async (
  userId: string,
  packageId: string,
  query: TableQuery,
): Promise<GetPackageSchedulesResponse> => {
  const existingPackage =
    await findPackageById(packageId);

  if (!existingPackage) {
    throw new CustomError(
      "Package not found",
      404,
    );
  }

  await assertCanEditPackage(userId, existingPackage, "You are not authorized to manage this package");

  const schedules =
    await findPackageSchedules(packageId, query);

  const now = new Date();

 return schedules.map((schedule) => {
  let displayStatus: PackageScheduleDisplayStatus;

  if (schedule.status === "CANCELLED") {
    displayStatus = "CANCELLED";

  } else if (schedule.status === "DRAFT") {
    displayStatus = "NEW";

  } else if (schedule.endDate < now) {
    displayStatus = "COMPLETED";

  } else if (
    schedule.bookingEndDate &&
    schedule.bookingEndDate < now
  ) {
    displayStatus = "CLOSED";

  } else if (schedule.availableSeats <= 0) {
    displayStatus = "SOLD_OUT";

  } else {
    displayStatus = "AVAILABLE";
  }

  return {
    ...schedule,
    displayStatus,
  };
});
};

export const updatePackageScheduleService = async (
  userId: string,
  packageId: string,
  scheduleId: string,
  input: UpdatePackageScheduleInput,
): Promise<UpdatePackageScheduleResponse> => {
  const existingPackage =
    await findPackageById(packageId);

  if (!existingPackage) {
    throw new CustomError(
      "Package not found",
      404,
    );
  }

  await assertCanEditPackage(userId, existingPackage, "You are not authorized to manage this package");

  const existingSchedule =
    await findPackageScheduleById(scheduleId);

  if (
    !existingSchedule ||
    existingSchedule.packageId !== packageId
  ) {
    throw new CustomError(
      "Package schedule not found",
      404,
    );
  }
  const price =
  input.price !== undefined
    ? input.price
    : existingSchedule.price;

const adultPrice =
  input.adultPrice !== undefined
    ? input.adultPrice
    : existingSchedule.adultPrice;

const childPrice =
  input.childPrice !== undefined
    ? input.childPrice
    : existingSchedule.childPrice;


    const hasSinglePrice = price !== null;
const hasAdultPrice = adultPrice !== null;
const hasChildPrice = childPrice !== null;

if (hasSinglePrice && (hasAdultPrice || hasChildPrice)) {
  throw new CustomError(
    "Use either single price or adult/child prices, not both",
    400,
  );
}

if (!hasSinglePrice && (!hasAdultPrice || !hasChildPrice)) {
  throw new CustomError(
    "Provide either a single price or both adult and child prices",
    400,
  );
}

  const startDate =
    input.startDate ?? existingSchedule.startDate;

  const endDate =
    input.endDate ?? existingSchedule.endDate;

  if (endDate <= startDate) {
    throw new CustomError(
      "End date must be after start date",
      400,
    );
  }

  const minParticipants =
    input.minParticipants ??
    existingSchedule.minParticipants;

  const maxParticipants =
    input.maxParticipants ??
    existingSchedule.maxParticipants;

  if (minParticipants > maxParticipants) {
    throw new CustomError(
      "Minimum participants cannot exceed maximum participants",
      400,
    );
  }

  const bookedSeats =
    existingSchedule.maxParticipants -
    existingSchedule.availableSeats;

  if (maxParticipants < bookedSeats) {
    throw new CustomError(
      "Capacity cannot be lower than existing booked seats",
      400,
    );
  }

  const bookingStartDate =
    input.bookingStartDate ??
    existingSchedule.bookingStartDate;

  const bookingEndDate =
    input.bookingEndDate ??
    existingSchedule.bookingEndDate;

  if (
    bookingStartDate &&
    bookingEndDate &&
    bookingEndDate <= bookingStartDate
  ) {
    throw new CustomError(
      "Booking end date must be after booking start date",
      400,
    );
  }

  const allowPartialPayment =
    input.allowPartialPayment ??
    existingSchedule.allowPartialPayment;

  const depositType =
    input.depositType !== undefined
      ? input.depositType
      : existingSchedule.depositType;

  const depositValue =
    input.depositValue !== undefined
      ? input.depositValue
      : existingSchedule.depositValue;

  const balanceDueDaysBeforeStart =
    input.balanceDueDaysBeforeStart !== undefined
      ? input.balanceDueDaysBeforeStart
      : existingSchedule.balanceDueDaysBeforeStart;

  if (allowPartialPayment) {
    if (
      !depositType ||
      depositValue === null ||
      depositValue === undefined ||
      balanceDueDaysBeforeStart === null ||
      balanceDueDaysBeforeStart === undefined
    ) {
      throw new CustomError(
        "Deposit type, deposit value, and balance due days are required when partial payment is enabled",
        400,
      );
    }

    if (
      depositType === "PERCENTAGE" &&
      depositValue >= 100
    ) {
      throw new CustomError(
        "Percentage deposit must be less than 100",
        400,
      );
    }

    if (
      bookingStartDate &&
      new Date(
        startDate.getTime() -
          balanceDueDaysBeforeStart *
            24 *
            60 *
            60 *
            1000,
      ) < bookingStartDate
    ) {
      throw new CustomError(
        "Balance due date cannot be before booking start date",
        400,
      );
    }
  }

  return updatePackageSchedule(
    scheduleId,
    input,
  );
};


export const updatePackageScheduleTypeService = async (
  userId: string,
  packageId: string,
  input: UpdatePackageScheduleTypeInput,
): Promise<UpdatePackageScheduleTypeResponse> => {
  const existingPackage =
    await findPackageById(packageId);

  if (!existingPackage) {
    throw new CustomError(
      "Package not found",
      404,
    );
  }

  await assertCanEditPackage(userId, existingPackage, "You are not authorized to manage this package");

  return updatePackageScheduleType(
    packageId,
    input.scheduleType,
  );
};

export const cancelPackageScheduleService = async (
  userId: string,
  packageId: string,
  scheduleId: string,
  input: CancelPackageScheduleInput,
): Promise<CancelPackageScheduleResponse> => {
  const existingPackage =
    await findPackageById(packageId);

  if (!existingPackage) {
    throw new CustomError(
      "Package not found",
      404,
    );
  }

  await assertCanEditPackage(userId, existingPackage, "You are not authorized to manage this package");

  const existingSchedule =
    await findPackageScheduleById(scheduleId);

  if (
    !existingSchedule ||
    existingSchedule.packageId !== packageId
  ) {
    throw new CustomError(
      "Package schedule not found",
      404,
    );
  }

  if (existingSchedule.status === "CANCELLED") {
    throw new CustomError(
      "Package schedule is already cancelled",
      409,
    );
  }

  if (existingSchedule.status === "COMPLETED") {
    throw new CustomError(
      "Completed schedule cannot be cancelled",
      400,
    );
  }

  return cancelPackageSchedule(
    scheduleId,
    input.reason,
  );
};

export const bulkCancelPackageSchedulesService = async (
  userId: string,
  packageId: string,
  input: BulkCancelPackageSchedulesInput,
): Promise<BulkCancelPackageSchedulesResponse> => {
  const existingPackage =
    await findPackageById(packageId);

  if (!existingPackage) {
    throw new CustomError(
      "Package not found",
      404,
    );
  }

  await assertCanEditPackage(userId, existingPackage, "You are not authorized to manage this package");

  const uniqueScheduleIds = [
    ...new Set(input.scheduleIds),
  ];

  const schedules =
    await findPackageSchedulesByIds(
      packageId,
      uniqueScheduleIds,
    );

  if (schedules.length !== uniqueScheduleIds.length) {
    throw new CustomError(
      "One or more package schedules were not found",
      404,
    );
  }

  const alreadyCancelled = schedules.some(
    (schedule) =>
      schedule.status === "CANCELLED",
  );

  if (alreadyCancelled) {
    throw new CustomError(
      "One or more schedules are already cancelled",
      409,
    );
  }

  const completedSchedule = schedules.some(
    (schedule) =>
      schedule.status === "COMPLETED",
  );

  if (completedSchedule) {
    throw new CustomError(
      "Completed schedules cannot be cancelled",
      400,
    );
  }

  const result =
    await bulkCancelPackageSchedules(
      packageId,
      uniqueScheduleIds,
      input.reason,
    );

  return {
    cancelledCount: result.count,
  };
};

export const openPackageScheduleService = async (
  userId: string,
  packageId: string,
  scheduleId: string,
): Promise<OpenPackageScheduleResponse> => {
  const existingPackage =
    await findPackageById(packageId);

  if (!existingPackage) {
    throw new CustomError(
      "Package not found",
      404,
    );
  }

  await assertCanEditPackage(userId, existingPackage, "You are not authorized to manage this package");

  const existingSchedule =
    await findPackageScheduleById(scheduleId);

  if (
    !existingSchedule ||
    existingSchedule.packageId !== packageId
  ) {
    throw new CustomError(
      "Package schedule not found",
      404,
    );
  }

  if (existingSchedule.status === "OPEN") {
    throw new CustomError(
      "Package schedule is already open",
      409,
    );
  }

  if (existingSchedule.status === "CANCELLED") {
    throw new CustomError(
      "Cancelled schedule cannot be opened",
      400,
    );
  }

  if (existingSchedule.status === "COMPLETED") {
    throw new CustomError(
      "Completed schedule cannot be opened",
      400,
    );
  }

  if (existingSchedule.status !== "DRAFT") {
    throw new CustomError(
      "Only draft schedules can be opened",
      400,
    );
  }

  if (existingSchedule.startDate <= new Date()) {
    throw new CustomError(
      "Cannot open schedule in the past",
      400,
    );
  }

  return openPackageSchedule(scheduleId);
};


export const publishPackageService = async (
  userId: string,
  packageId: string,
): Promise<PublishPackageResponse> => {
  const existingPackage =
    await findPackageForPublish(packageId);

  if (!existingPackage) {
    throw new CustomError(
      "Package not found",
      404,
    );
  }

  await assertCanEditPackage(userId, existingPackage, "You are not authorized to manage this package");

  if (existingPackage.status === "PUBLISHED") {
    throw new CustomError(
      "Package is already published",
      409,
    );
  }

  if (existingPackage.status === "CANCELLED") {
    throw new CustomError(
      "Cancelled package cannot be published",
      400,
    );
  }

  if (!existingPackage.title) {
    throw new CustomError(
      "Package title is required before publishing",
      400,
    );
  }

  if (!existingPackage.locationId) {
    throw new CustomError(
      "Package location is required before publishing",
      400,
    );
  }

  if (
    !existingPackage.durationDays ||
    !existingPackage.difficulty
  ) {
    throw new CustomError(
      "Package basics must be completed before publishing",
      400,
    );
  }

  if (existingPackage.itineraryDays.length === 0) {
    throw new CustomError(
      "Package itinerary is required before publishing",
      400,
    );
  }

  // A team package needs the team to still reach the trek's level
  // (team-accounts-checklist.md §1); members may have left since the draft.
  if (existingPackage.teamId && (await findUserRole(userId)) !== "ADMIN") {
    const trek = await findMasterTrekById(existingPackage.masterTrekId);
    const level = teamMaxDifficulty(await findTeamLevelMemberTypes(existingPackage.teamId));

    if (trek?.difficulty && (!level || !reaches(level.maxDifficulty, trek.difficulty))) {
      throw new CustomError(
        level
          ? `This team can publish packages up to ${level.maxDifficulty} difficulty`
          : "This team has no approved trek-role member",
        403,
      );
    }
  }

  // No departure is needed: a published package without one can be found
  // and enquired about, and becomes bookable once a departure opens
  // (package-create-checklist.md Â§7).
  const missing = missingForPublish(existingPackage);

  if (missing.length > 0) {
    throw new CustomError(
      `Complete these before publishing: ${missing.join(", ")}`,
      400,
    );
  }

  // First publish starts the "New" badge window; re-publishing keeps it.
  return publishPackage(packageId, !existingPackage.publishedAt);
};

export const deactivatePackageService = async (
  userId: string,
  packageId: string,
): Promise<DeactivatePackageResponse> => {
  const existingPackage =
    await findPackageById(packageId);

  if (!existingPackage) {
    throw new CustomError(
      "Package not found",
      404,
    );
  }

  await assertCanEditPackage(userId, existingPackage, "You are not authorized to manage this package");

  if (existingPackage.status === "INACTIVE") {
    throw new CustomError(
      "Package is already deactivated",
      409,
    );
  }

  if (existingPackage.status === "DRAFT") {
    throw new CustomError(
      "Draft package cannot be deactivated",
      400,
    );
  }

  if (existingPackage.status === "CANCELLED") {
    throw new CustomError(
      "Cancelled package cannot be deactivated",
      400,
    );
  }

  return deactivatePackage(packageId);
};


export const getMyActivitiesService = async (
  userId: string,
  query: GetMyActivitiesQuery,
): Promise<GetMyActivitiesResponse> => {
  if (query.teamId) {
    const member = await findTeamMember(query.teamId, userId);

    if (member?.status !== "ACTIVE") {
      throw new CustomError("You are not an active member of this team", 403);
    }
  }

  const { packages, total } =
    await findVendorPackages(userId, query);

  const now = new Date();

  const items = packages.map((pkg) => {
    const nextSchedule =
      pkg.schedules.find(
        (schedule) =>
          schedule.startDate > now,
      ) ?? null;

    return {
      id: pkg.id,
      title: pkg.title,
      status: pkg.status,
      durationDays: pkg.durationDays,
      durationHours: pkg.durationHours ?? null,
      itineraryType: pkg.itineraryType,

      nextSchedule: nextSchedule
        ? {
            id: nextSchedule.id,
            price: nextSchedule.price,
            adultPrice: nextSchedule.adultPrice,
            childPrice: nextSchedule.childPrice,
            currency: nextSchedule.currency,
            startDate: nextSchedule.startDate,
            endDate: nextSchedule.endDate,
            availableSeats:
              nextSchedule.availableSeats,
          }
        : null,
    };
  });

  const { items: pageItems, nextCursor, hasNextPage } = tablePage(items, query.limit);
  return {
    items: pageItems,

    pagination: {
      nextCursor,
      hasNextPage,
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(
        total / query.limit,
      ),
    },
  };
};



export const searchPublicPackagesService = async (
  query: SearchPackagesQuery,
): Promise<SearchPackagesResponse> => {
  const now = new Date();

  const { packages, total } =
    await searchPublicPackages(query, now);

    const getScheduleDisplayPrice = (schedule: {
  price: number | null;
  adultPrice: number | null;
  childPrice: number | null;
}): number | null => {
  if (schedule.price !== null) {
    return schedule.price;
  }

  if (
    schedule.adultPrice !== null &&
    schedule.childPrice !== null
  ) {
    return Math.min(
      schedule.adultPrice,
      schedule.childPrice,
    );
  }

  if (schedule.adultPrice !== null) {
    return schedule.adultPrice;
  }

  if (schedule.childPrice !== null) {
    return schedule.childPrice;
  }

  return null;
};

    const getStartingPriceAndCurrency = (
  schedules: Array<{
    price: number | null;
    adultPrice: number | null;
    childPrice: number | null;
    currency: string;
  }>,
): { startingPrice: number | null; currency: string | null } => {
  let startingPrice: number | null = null;
  let currency: string | null = null;

  for (const schedule of schedules) {
    const displayPrice = getScheduleDisplayPrice(schedule);
    if (displayPrice === null) continue;

    if (startingPrice === null || displayPrice < startingPrice) {
      startingPrice = displayPrice;
      currency = schedule.currency;
    }
  }

  return { startingPrice, currency };
};


  const items: PublicPackageSearchItem[] = packages.map(
    (pkg) => {
      const { startingPrice, currency } = getStartingPriceAndCurrency(
        pkg.schedules,
      );

      let rating: number | null = null;
      if (pkg.reviews.length > 0) {
        const totalRating = pkg.reviews.reduce(
          (acc, review) => acc + review.rating,
          0,
        );
        rating =
          Math.round((totalRating / pkg.reviews.length) * 10) / 10;
      }

      return {
        id: pkg.id,
        title: pkg.title,
        galleryImages: pkg.galleryImages,
        location: pkg.location,
        difficulty: pkg.difficulty,
        durationDays: pkg.durationDays,
        durationHours: pkg.durationHours ?? null,
        itineraryType: pkg.itineraryType,

        trekLeader: pkg.createdBy
          ? {
              id: pkg.createdBy.id,
              name: pkg.createdBy.name,
              avatarUrl: pkg.createdBy.avatarUrl,
            }
          : null,

        rating,

        startingPrice,
        originalPrice: null,
        currency,
      };
    },
  );

  const { items: pageItems, nextCursor, hasNextPage } = tablePage(items, query.limit);
  return {
    items: pageItems,

    pagination: {
      nextCursor,
      hasNextPage,
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    },
  };
};



export const getPublicPackageDetailService = async (
  packageId: string,
): Promise<PublicPackageDetail> => {
  const pkg = await findPublicPackageDetail(packageId);

  if (!pkg) {
    throw new CustomError("Package not found", 404);
  }

  const guideProfile = await getGuideProfileService(pkg.createdBy.id);

  const { byPackage } = await getBookingCounts();
  const packageReviews = (pkg as { reviews?: { rating: number }[] }).reviews ?? [];
  const packageRating = packageReviews.length
    ? Math.round((packageReviews.reduce((sum, r) => sum + r.rating, 0) / packageReviews.length) * 10) / 10
    : null;
  const tags = resolvePackageTags(
    tagFactsFor(
      {
        route: pkg.route ?? null,
        durationDays: pkg.durationDays ?? null,
        publishedAt: pkg.publishedAt ?? null,
        tags: pkg.tags as unknown as StoredTag[],
      },
      {
        beginnerFriendly: pkg.masterTrek?.beginnerFriendly ?? false,
        nextDepartureSeats: pkg.schedules[0]?.availableSeats ?? null,
        rating: packageRating,
        reviewCount: packageReviews.length,
        isMostPopular: mostPopularPackageIds(byPackage).has(pkg.id),
      },
    ),
  );

  const locationContext = await getLocationContextService(
    pkg.location?.id ?? pkg.masterTrek?.locationId ?? null,
  );


   const getScheduleDisplayPrice = (schedule: {
  price: number | null;
  adultPrice: number | null;
  childPrice: number | null;
}): number | null => {
  if (schedule.price !== null) {
    return schedule.price;
  }

  if (
    schedule.adultPrice !== null &&
    schedule.childPrice !== null
  ) {
    return Math.min(
      schedule.adultPrice,
      schedule.childPrice,
    );
  }

  return null;
};

    const getStartingPrice = (
  schedules: Array<{
    price: number | null;
    adultPrice: number | null;
    childPrice: number | null;
  }>,
): number | null => {
  const prices = schedules
    .map(getScheduleDisplayPrice)
    .filter(
      (price): price is number =>
        price !== null,
    );

  return prices.length > 0
    ? Math.min(...prices)
    : null;
};


  const startingPrice = getStartingPrice(
    pkg.schedules,
  );
  const firstSchedule = pkg.schedules[0] ?? null;


  return {
    id: pkg.id,

    title: pkg.title,
    description: pkg.description,

    galleryImages: pkg.galleryImages,

    location: pkg.location
      ? {
          id: pkg.location.id,
          name: pkg.location.name,
        }
      : null,

    difficulty: pkg.difficulty,
    durationDays: pkg.durationDays,
    durationHours: pkg.durationHours ?? null,
    itineraryType: pkg.itineraryType,
    distanceKm: pkg.distanceKm,

    // For team packages the guide is the member who created the package.
    trekLeader: {
      id: pkg.createdBy.id,
      name: pkg.createdBy.name,
      avatarUrl: pkg.createdBy.avatarUrl,
      // Public host page id (/host/{hostId}); only approved vendors have a public page.
      hostId:
        pkg.createdBy.vendorProfile?.verificationStatus === "APPROVED"
          ? pkg.createdBy.vendorProfile.id
          : null,
      ...guideProfile,
    },

    itineraryDays: pkg.itineraryDays,

    highlights: pkg.highlights,
    tags,
    ascentDistanceKm: pkg.ascentDistanceKm ?? null,
    ascentTime: pkg.ascentTime ?? null,
    descentDistanceKm: pkg.descentDistanceKm ?? null,
    descentTime: pkg.descentTime ?? null,
    inclusions: pkg.inclusions,
    exclusions: pkg.exclusions,
    packingList: pkg.packingList,

    fitnessAndExperienceRequirement:
      pkg.fitnessAndExperienceRequirement,

    meetingPoint: pkg.meetingPoint,
    instructions: pkg.instructions,

    trekInfo: {
      name: pkg.masterTrek.name,

      overview: pkg.masterTrek.overview,
      howToReach: pkg.masterTrek.howToReach,

      fitnessInfo: pkg.masterTrek.fitnessInfo,
      safetyInfo: pkg.masterTrek.safetyInfo,
      permitInfo: pkg.masterTrek.permitInfo,
      sustainabilityInfo:
        pkg.masterTrek.sustainabilityInfo,

      bestSeason: pkg.masterTrek.bestSeason,
      beginnerFriendly:
        pkg.masterTrek.beginnerFriendly,

      maxAltitude: pkg.masterTrek.maxAltitude,
    },


    ...locationContext,

    startingPrice,
    currency: firstSchedule?.currency ?? null,

    schedules: pkg.schedules,
  };
};


export const getPackagesByLocationService = async (
  locationId: string,
  query: LocationPackagesQuery,
) => {
  const { page, limit } = query;

  const location = await findLocationById(locationId);

  if (!location) {
    throw new CustomError("Location not found", 404);
  }

  const locationIds =
    await findLocationAndDescendantIds(locationId);

  const { packages, total } =
    await findPublicPackagesByLocationIds(
      locationIds,
      query,
    );

    const getScheduleDisplayPrice = (schedule: {
  price: number | null;
  adultPrice: number | null;
  childPrice: number | null;
}): number | null => {
  if (schedule.price !== null) {
    return schedule.price;
  }

  if (
    schedule.adultPrice !== null &&
    schedule.childPrice !== null
  ) {
    return Math.min(
      schedule.adultPrice,
      schedule.childPrice,
    );
  }

  return null;
};

    const getStartingPrice = (
  schedules: Array<{
    price: number | null;
    adultPrice: number | null;
    childPrice: number | null;
  }>,
): number | null => {
  const prices = schedules
    .map(getScheduleDisplayPrice)
    .filter(
      (price): price is number =>
        price !== null,
    );

  return prices.length > 0
    ? Math.min(...prices)
    : null;
};



  const items = packages.map((pkg) => {
    const startingPrice = getStartingPrice(
      pkg.schedules,
    );
    const firstSchedule = pkg.schedules[0] ?? null;

    return {
      id: pkg.id,
      title: pkg.title,
      galleryImages: pkg.galleryImages,

      location: pkg.location
        ? {
            id: pkg.location.id,
            name: pkg.location.name,
          }
        : null,

      difficulty: pkg.difficulty,
      durationDays: pkg.durationDays,
      durationHours: pkg.durationHours ?? null,
      itineraryType: pkg.itineraryType,

      trekLeader: pkg.createdBy
        ? {
            id: pkg.createdBy.id,
            name: pkg.createdBy.name,
            avatarUrl: pkg.createdBy.avatarUrl,
          }
        : null,

      rating: null,

      startingPrice,
      originalPrice: null,

      currency: firstSchedule?.currency ?? null,
    };
  });

  const { items: pageItems, nextCursor, hasNextPage } = tablePage(items, query.limit);
  return {
    items: pageItems,

    pagination: {
      nextCursor,
      hasNextPage,
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
};


export const getUpcomingDeparturesService = async (query: UpcomingDeparturesQuery) => {
  const schedules = await findUpcomingDepartures(query);
  const rows = schedules.map((schedule) => {
    const pkg = schedule.package;
    const trek = pkg.masterTrek;
    const guide = pkg.createdBy;
    const ratingSum = pkg.reviews.reduce((sum, review) => sum + review.rating, 0);
    return {
      scheduleId: schedule.id,
      packageId: pkg.id,
      packageTitle: pkg.title,
      masterTrekId: trek.id,
      masterTrek: { id: trek.id, slug: trek.slug, name: trek.name },
      title: pkg.title ?? trek.name,
      image: pkg.galleryImages[0] ?? trek.coverImageUrl ?? null,
      location: pkg.location,
      difficulty: pkg.difficulty,
      durationDays: pkg.durationDays,
      durationHours: pkg.durationHours ?? null,
      itineraryType: pkg.itineraryType,
      distanceKm: pkg.distanceKm ?? trek.distanceKm,
      maxAltitude: trek.maxAltitude,
      rating: pkg.reviews.length ? Math.round(ratingSum * 10 / pkg.reviews.length) / 10 : null,
      startDate: schedule.startDate,
      endDate: schedule.endDate,
      price: schedule.price,
      adultPrice: schedule.adultPrice,
      childPrice: schedule.childPrice,
      currency: schedule.currency,
      availableSeats: schedule.availableSeats,
      maxParticipants: schedule.maxParticipants,
      trekLeader: {
        id: guide.id,
        name: guide.name,
        avatarUrl: guide.avatarUrl,
        hostId: guide.vendorProfile?.verificationStatus === "APPROVED" ? guide.vendorProfile.id : null,
      },
    };
  });
  return cursorPage(rows, query.limit, (row) => ({ key: row.startDate.toISOString(), id: row.packageId }));
};

export const getPackageCreationContextsService = async (
  userId: string,
): Promise<PackageCreationContext[]> => {
  const vendor =
    await getVendorPackageCreationProfile(userId);

  if (!vendor) {
    throw new CustomError("User not found", 404);
  }

  const contexts: PackageCreationContext[] = [];

  if (vendor.role === "ADMIN") {
    // Staff create packages on every trek, owned by themselves.
    contexts.push({
      type: "INDIVIDUAL",
      teamId: null,
      name: vendor.name,
      logoUrl: vendor.avatarUrl,
      vendorType: null,
      maxDifficulty: ADMIN_MAX_DIFFICULTY,
    });
  } else {
    if (
      !vendor.vendorProfile ||
      vendor.vendorProfile.verificationStatus !== "APPROVED" ||
      !vendor.vendorProfile.vendorType
    ) {
      throw new CustomError(
        "Approved vendor profile is required",
        403,
      );
    }

    // Experience roles get no individual trek context (trek-access-checklist.md Â§1).
    const maxDifficulty = trekMaxDifficulty(vendor.vendorProfile.vendorType);

    if (maxDifficulty) {
      contexts.push({
        type: "INDIVIDUAL",
        teamId: null,
        name: vendor.name,
        logoUrl: vendor.avatarUrl,
        vendorType: vendor.vendorProfile.vendorType,
        maxDifficulty,
      });
    }
  }

  const memberships =
    await getVendorActiveTeamsForPackageCreation(
      userId,
    );

  for (const membership of memberships) {
    // Only trek-role members count; a team without one gets no trek context.
    const level = teamMaxDifficulty(
      membership.team.members.map((member) => member.user.vendorProfile?.vendorType),
    );

    if (!level) {
      continue;
    }

    contexts.push({
      type: "TEAM",
      teamId: membership.team.id,
      name: membership.team.name,
      logoUrl: membership.team.logoUrl,
      highestVendorType: level.vendorType,
      maxDifficulty: level.maxDifficulty,
    });
  }

  return contexts;
}

export const completePackageScheduleService = async (
  userId: string,
  packageId: string,
  scheduleId: string,
): Promise<CompletePackageScheduleResponse> => {
  const schedule =
    await findPackageScheduleForCompletion(
      packageId,
      scheduleId,
    );

  if (!schedule) {
    throw new CustomError(
      "Package schedule not found",
      404,
    );
  }

  await assertCanEditPackage(userId, schedule.package, "You are not authorized to complete this trek");

  if (schedule.status === "COMPLETED") {
    return {
      schedule: {
        id: schedule.id,
        packageId: schedule.packageId,
        status: "COMPLETED",
        startDate: schedule.startDate,
        endDate: schedule.endDate,
        updatedAt: schedule.updatedAt,
      },
      completedBookings: 0,
      alreadyCompleted: true,
    };
  }

  if (
    schedule.status !== "OPEN" &&
    schedule.status !== "CLOSED"
  ) {
    throw new CustomError(
      "Only open or closed schedules can be completed",
      400,
    );
  }

  if (schedule.endDate > new Date()) {
    throw new CustomError(
      "Trek has not ended yet",
      400,
    );
  }

  const result =
    await completePackageScheduleAndBookings(
      packageId,
      scheduleId,
    );

  return {
    schedule: {
      id: result.id,
      packageId: result.packageId,
      status: "COMPLETED",
      startDate: result.startDate,
      endDate: result.endDate,
      updatedAt: result.updatedAt,
    },
    completedBookings: result.completedBookings,
    alreadyCompleted: false,
  };
};
