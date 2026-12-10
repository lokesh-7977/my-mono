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
import type { Difficulty } from "@mono/database";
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
  findPackageById,
  findPackageForPublish,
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
import type { UpcomingDeparturesQuery, AddPackageItineraryDayInput, AddPackageItineraryDayResponse, BulkCancelPackageSchedulesInput, BulkCancelPackageSchedulesResponse, CancelPackageScheduleInput, CancelPackageScheduleResponse, CompletePackageScheduleResponse, CreatePackageInput, CreatePackageItineraryInput, CreatePackageItineraryResponse, CreatePackageResponse, CreatePackageScheduleInput, CreatePackageScheduleResponse, DeactivatePackageResponse, DeletePackageItineraryDayResponse, GetMyActivitiesQuery, GetMyActivitiesResponse, GetPackageItineraryResponse, GetPackageRoutesResponse, GetPackageSchedulesResponse, LocationPackagesQuery, OpenPackageScheduleResponse, PackageCreationContext, PackageScheduleDisplayStatus, PublicPackageDetail, PublicPackageSearchItem, PublishPackageResponse, SearchPackagesQuery, SearchPackagesResponse, UpdatePackageBasicsInput, UpdatePackageBasicsResponse, UpdatePackageInclusionsInput, UpdatePackageInclusionsResponse, UpdatePackageItineraryDayInput, UpdatePackageItineraryDayResponse, UpdatePackageScheduleInput, UpdatePackageScheduleResponse, UpdatePackageScheduleTypeInput, UpdatePackageScheduleTypeResponse } from "../types/package.js";
import { CustomError } from "../utils/custom-error.js";
import { assertOwnUploads } from "./media-ownership.service.js";
import { DIFFICULTY_RANK, VENDOR_CAPABILITY } from "../utils/vendor-capability.js";
import { findLocationByIdRepo } from "../repositories/location.repository.js";
import { findLocationById } from "../repositories/master-trek.repository.js";
import { findTeamMember } from "../repositories/team.repository.js";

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

  // INDIVIDUAL PACKAGE
  if (!data.teamId) {
    const vendor =
      await getVendorPackageCreationProfile(userId);

    if (
      !vendor?.vendorProfile ||
      vendor.vendorProfile.verificationStatus !==
        "APPROVED" ||
      !vendor.vendorProfile.vendorType
    ) {
      throw new CustomError(
        "Approved vendor profile is required",
        403,
      );
    }

    const capability =
      VENDOR_CAPABILITY[
        vendor.vendorProfile.vendorType
      ];

    if (
      DIFFICULTY_RANK[masterTrek.difficulty] >
      DIFFICULTY_RANK[capability.maxDifficulty]
    ) {
      throw new CustomError(
        `Your vendor profile can create packages up to ${capability.maxDifficulty} difficulty`,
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

  let maxDifficulty: Difficulty | null = null;

  for (
    const member of selectedMembership.team.members
  ) {
    const vendorType =
      member.user.vendorProfile?.vendorType;

    if (!vendorType) {
      continue;
    }

    const memberMaxDifficulty =
      VENDOR_CAPABILITY[vendorType].maxDifficulty;

    if (
      !maxDifficulty ||
      DIFFICULTY_RANK[memberMaxDifficulty] >
        DIFFICULTY_RANK[maxDifficulty]
    ) {
      maxDifficulty = memberMaxDifficulty;
    }
  }

  if (!maxDifficulty) {
    throw new CustomError(
      "Team has no approved vendor members",
      403,
    );
  }

  if (
    DIFFICULTY_RANK[masterTrek.difficulty] >
    DIFFICULTY_RANK[maxDifficulty]
  ) {
    throw new CustomError(
      `This team can create packages up to ${maxDifficulty} difficulty`,
      403,
    );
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

  if (existingPackage.createdByUserId !== userId) {
    throw new CustomError(
      "You are not authorized to update this package",
      403,
    );
  }

  if (data.locationId !== undefined) {
    const location = await findLocationByIdRepo(data.locationId);

    if (!location) {
      throw new CustomError("Location not found", 404);
    }
  }

  if (data.galleryImages?.length) {
    // New photos must be the vendor's own confirmed uploads; photos already on
    // the package or on its master trek (staff uploads) may be kept or reused.
    const trek = await findMasterTrekById(existingPackage.masterTrekId);
    await assertOwnUploads(userId, data.galleryImages, "PACKAGE_GALLERY", [
      ...existingPackage.galleryImages,
      ...(trek?.galleryImages ?? []),
      trek?.coverImageUrl,
    ]);
  }

  return updatePackageBasics(packageId, data);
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

  if (existingPackage.createdByUserId !== userId) {
    throw new CustomError(
      "You are not authorized to access this package",
      403,
    );
  }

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

  if (existingPackage.createdByUserId !== userId) {
    throw new CustomError(
      "You are not authorized to access this package",
      403,
    );
  }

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

  if (existingPackage.createdByUserId !== userId) {
    throw new CustomError(
      "You are not authorized to update this package",
      403,
    );
  }

  const route = await findRouteForMasterTrek(
    input.routeId,
    existingPackage.masterTrekId,
  );

  if (!route) {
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
  // already set (package-ascent-descent-stats-checklist.md §4.2).
  const stats: Record<string, number | string> = {};
  for (const key of ["ascentDistanceKm", "ascentTime", "descentDistanceKm", "descentTime"] as const) {
    const fromRoute = (route as Record<string, unknown>)[key];
    const current = (existingPackage as Record<string, unknown>)[key];
    if ((current === null || current === undefined) && fromRoute !== null && fromRoute !== undefined) {
      stats[key] = fromRoute as number | string;
    }
  }


  const result =
    await createPackageItinerary(
      packageId,
      input.routeId,
      input.days,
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
    routeId: result.routeId!,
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

  if (existingPackage.createdByUserId !== userId) {
    throw new CustomError(
      "You are not authorized to update this package",
      403,
    );
  }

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

  return updatePackageItineraryDay(
    dayId,
    input,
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

  if (existingPackage.createdByUserId !== userId) {
    throw new CustomError(
      "You are not authorized to update this package",
      403,
    );
  }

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

  return deletePackageItineraryDay(dayId);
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

  if (existingPackage.createdByUserId !== userId) {
    throw new CustomError(
      "You are not authorized to update this package",
      403,
    );
  }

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


  return addPackageItineraryDay(
    packageId,
    input,
  );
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

  if (existingPackage.createdByUserId !== userId) {
    throw new CustomError(
      "You are not authorized to update this package",
      403,
    );
  }

  return updatePackageInclusions(
    packageId,
    input,
  );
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

  if (existingPackage.createdByUserId !== userId) {
    throw new CustomError(
      "You are not authorized to manage this package",
      403,
    );
  }

 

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

  if (input.minParticipants > input.maxParticipants) {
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

  if (existingPackage.createdByUserId !== userId) {
    throw new CustomError(
      "You are not authorized to manage this package",
      403,
    );
  }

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

  if (existingPackage.createdByUserId !== userId) {
    throw new CustomError(
      "You are not authorized to manage this package",
      403,
    );
  }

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

  if (existingPackage.createdByUserId !== userId) {
    throw new CustomError(
      "You are not authorized to manage this package",
      403,
    );
  }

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

  if (existingPackage.createdByUserId !== userId) {
    throw new CustomError(
      "You are not authorized to manage this package",
      403,
    );
  }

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

  if (existingPackage.createdByUserId !== userId) {
    throw new CustomError(
      "You are not authorized to manage this package",
      403,
    );
  }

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

  if (existingPackage.createdByUserId !== userId) {
    throw new CustomError(
      "You are not authorized to manage this package",
      403,
    );
  }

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

  if (existingPackage.createdByUserId !== userId) {
    throw new CustomError(
      "You are not authorized to manage this package",
      403,
    );
  }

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

  if (existingPackage.schedules.length === 0) {
    throw new CustomError(
      "At least one schedule is required before publishing",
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

  if (existingPackage.createdByUserId !== userId) {
    throw new CustomError(
      "You are not authorized to manage this package",
      403,
    );
  }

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
  const VENDOR_CAPABILITY = {
  LOCAL_TRAIL_GUIDE: {
    rank: 1,
    maxDifficulty: "EASY",
  },

  ACTIVITY_HOST: {
    rank: 1,
    maxDifficulty: "EASY",
  },

  CAMP_OPERATOR: {
    rank: 1,
    maxDifficulty: "EASY",
  },

  TREK_LEADER: {
    rank: 2,
    maxDifficulty: "MODERATE",
  },

  EXPERIENCE_ORGANIZER: {
    rank: 2,
    maxDifficulty: "MODERATE",
  },

  MOUNTAINEER: {
    rank: 3,
    maxDifficulty: "PRO",
  },
} as const;
  const vendor =
    await getVendorPackageCreationProfile(userId);

  if (
    !vendor ||
    !vendor.vendorProfile ||
    vendor.vendorProfile.verificationStatus !== "APPROVED" ||
    !vendor.vendorProfile.vendorType
  ) {
    throw new CustomError(
      "Approved vendor profile is required",
      403,
    );
  }

  const vendorType =
    vendor.vendorProfile.vendorType;

  const individualCapability =
    VENDOR_CAPABILITY[vendorType];

  const contexts: PackageCreationContext[] = [
    {
      type: "INDIVIDUAL",
      teamId: null,
      name: vendor.name,
      logoUrl: vendor.avatarUrl,
      vendorType,
      maxDifficulty:
        individualCapability.maxDifficulty,
    },
  ];

  const memberships =
    await getVendorActiveTeamsForPackageCreation(
      userId,
    );

  for (const membership of memberships) {
    let highestVendorType:
      keyof typeof VENDOR_CAPABILITY | null = null;

    let highestRank = 0;

    for (const member of membership.team.members) {
      const memberVendorType =
        member.user.vendorProfile?.vendorType;

      if (!memberVendorType) {
        continue;
      }

      const capability =
        VENDOR_CAPABILITY[memberVendorType];

      if (capability.rank > highestRank) {
        highestRank = capability.rank;
        highestVendorType = memberVendorType;
      }
    }

    if (!highestVendorType) {
      continue;
    }

    contexts.push({
      type: "TEAM",
      teamId: membership.team.id,
      name: membership.team.name,
      logoUrl: membership.team.logoUrl,
      highestVendorType,
      maxDifficulty:
        VENDOR_CAPABILITY[highestVendorType]
          .maxDifficulty,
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

  const isDirectOwner =
    schedule.package.createdByUserId === userId;

  const isTeamMember = schedule.package.teamId
    ? Boolean(
        (
          await findTeamMember(
          schedule.package.teamId,
          userId,
          )
        )?.status === "ACTIVE",
      )
    : false;

  if (!isDirectOwner && !isTeamMember) {
    throw new CustomError(
      "You are not authorized to complete this trek",
      403,
    );
  }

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
