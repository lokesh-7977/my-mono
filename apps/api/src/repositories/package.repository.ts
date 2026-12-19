import { findSchedulesWithTrek } from "./booking-stats.repository.js";
import { findTeamLevelMemberTypes } from "./team.repository.js";
import { teamMaxDifficulty, reaches, DIFFICULTY_ORDER } from "../utils/vendor-capability.js";
import { normalizeSchedule } from "../utils/schedule-input.js";
import { CustomError } from "../utils/custom-error.js";
import { ScheduleStatus } from "@mono/database";
import { tableWindow, textMatch, type TableQuery } from "../utils/table-page.js";
import type { ItineraryType, MasterTrek, ScheduleType } from "@mono/database";
import { itineraryDuration } from "../utils/itinerary-type.js";
import { uuidv7 } from "uuidv7";
import type { UpcomingDeparturesQuery, AddPackageItineraryDayInput, CompletePackageScheduleResponse, CreatePackageInput, CreatePackageItineraryInput, CreatePackageScheduleInput, GetMyActivitiesQuery, SearchPackagesQuery, UpdatePackageBasicsInput, UpdatePackageInclusionsInput, UpdatePackageItineraryDayInput, UpdatePackageScheduleInput } from "../types/package.js";
import { toPaise } from "../utils/money.js";
import { prisma } from "../utils/prisma.js";

export const createPackage = async (
  userId: string,
  data: CreatePackageInput,
  masterTrek: MasterTrek,
) => {
  return prisma.package.create({
    data: {
      id: uuidv7(),

      createdByUserId: userId,
      teamId: data.teamId ?? null,

      masterTrekId: data.masterTrekId,

      title: masterTrek.name,
      description: null,
      locationId: masterTrek.locationId,
      difficulty: masterTrek.difficulty,
      durationDays: masterTrek.durationDays,
      // Single-day treks show hours, on the cards and in the duration tag.
      durationHours: masterTrek.durationHours,
      distanceKm: masterTrek.distanceKm,
    },

    include: {
      location: {
        select: {
          id: true,
          name: true,
          type: true,
        },
      },
    },
  });
};


export const findMasterTrekById = async (masterTrekId: string) => {
  return prisma.masterTrek.findUnique({
    where: {
      id: masterTrekId,
    },
  });
};

export const getVendorPackageCreationProfile = async (
  userId: string,
) => {
  return prisma.user.findUnique({
    where: {
      id: userId,
    },

    select: {
      id: true,
      name: true,
      avatarUrl: true,
      role: true,

      vendorProfile: {
        select: {
          vendorType: true,
          trekRole: true,
          verificationStatus: true,
        },
      },
    },
  });
};

export const getVendorActiveTeamsForPackageCreation = async (
  userId: string,
) => {
  return prisma.teamMember.findMany({
    where: {
      userId,
      status: "ACTIVE",
    },

    select: {
      team: {
        select: {
          id: true,
          name: true,
          logoUrl: true,

          members: {
            where: {
              status: "ACTIVE",
              user: {
                role: "VENDOR",
                status: "ACTIVE",
                isDeleted: false,

                vendorProfile: {
                  is: {
                    verificationStatus: "APPROVED",
                  },
                },
              },
            },

            select: {
              user: {
                select: {
                  vendorProfile: {
                    select: {
                      vendorType: true,
                      trekRole: true,
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  });
};


export const findPackageById = async (
  packageId: string,
) => {
  return prisma.package.findUnique({
    where: {
      id: packageId,
    },
  });
};


export const updatePackageBasics = async (
  packageId: string,
  data: Omit<UpdatePackageBasicsInput, "galleryMediaIds">,
) => {
  return prisma.package.update({
    where: {
      id: packageId,
    },

    data,

    include: {
      location: {
        select: {
          id: true,
          name: true,
          type: true,
        },
      },
    },
  });
};

export const findMasterTrekItinerary = async (
  masterTrekId: string,
  routeId: string,
) => {
  return prisma.trekRoute.findFirst({
    where: {
      id: routeId,
      masterTrekId,
    },

    select: {
      id: true,
      name: true,
      itineraryType: true,

      itineraryDays: {
        orderBy: {
          dayNumber: "asc",
        },

        select: {
          dayNumber: true,
          time: true,
          title: true,
          description: true,
          startLocation: true,
          endLocation: true,
          distanceKm: true,
          duration: true,
          altitude: true,
          imageUrls: true,

          activities: {
            select: {
              id: true,
              name: true,
              description: true,
              iconUrl: true,
            },
          },
        },
      },
    },
  });
};

export const findMasterTrekRoutes = async (
  masterTrekId: string,
  query: TableQuery,
) => {
  return prisma.trekRoute.findMany({
    where: {
      masterTrekId,
      ...(query.search && { OR: [{ name: textMatch(query.search) }, { startPoint: textMatch(query.search) }, { endPoint: textMatch(query.search) }] }),
    },

    ...tableWindow(query),
    orderBy: [{ name: "asc" }, { id: "asc" }],
    select: {
      id: true,
      name: true,
      description: true,

      distanceKm: true,
      difficulty: true,
      elevationGain: true,

      ascentTime: true,
      descentTime: true,

      startPoint: true,
      endPoint: true,

      isPopular: true,
      itineraryType: true,
    },
  });
};

export type PackageTrailStats = {
  ascentDistanceKm?: number | null;
  ascentTime?: string | null;
  descentDistanceKm?: number | null;
  descentTime?: string | null;
};

/**
 * Stores the vendor's own itinerary. `routeId` records the template the days
 * were prefilled from (optional, package-create-checklist.md §5); the duration
 * follows the number of days.
 */
export const createPackageItinerary = async (
  packageId: string,
  routeId: string | undefined,
  itineraryType: ItineraryType,
  days: Array<CreatePackageItineraryInput["days"][number] & { imageUrls: string[] }>,
  stats: PackageTrailStats = {},
) => {
  return prisma.$transaction(async (tx) => {

    await tx.package.update({
      where: {
        id: packageId,
      },

      data: {
        ...(routeId && { route: { connect: { id: routeId } } }),
        itineraryType,
        ...itineraryDuration(itineraryType, days.length),
        ...stats,
      },
    });

    for (const day of days) {
      await tx.packageItineraryDay.create({
        data: {
          id: uuidv7(),
          packageId,

          dayNumber: day.dayNumber,
          time: day.time ?? null,
          title: day.title,
          description: day.description,

          startLocation: day.startLocation,
          endLocation: day.endLocation,

          distanceKm: day.distanceKm,
          duration: day.duration,
          altitude: day.altitude,

          imageUrls: day.imageUrls,
        },
      });
    }

    return tx.package.findUnique({
      where: {
        id: packageId,
      },
      select: {
        id: true,
        routeId: true,

        itineraryDays: {
          orderBy: {
            dayNumber: "asc",
          },
          select: {
            id: true,
            dayNumber: true,
            time: true,
            title: true,
            description: true,
            startLocation: true,
            endLocation: true,
            distanceKm: true,
            duration: true,
            altitude: true,
            imageUrls: true,


          },
        },
      },
    });
  });
};



export const findPackageItineraryDay = async (
  packageId: string,
  dayId: string,
) => {
  return prisma.packageItineraryDay.findFirst({
    where: {
      id: dayId,
      packageId,
    },
  });
};

export const updatePackageItineraryDay = async (
  dayId: string,
  data: UpdatePackageItineraryDayInput,
) => {
  return prisma.packageItineraryDay.update({
    where: {
      id: dayId,
    },

    data: {
      ...(data.dayNumber !== undefined && {
        dayNumber: data.dayNumber,
      }),

      ...(data.time !== undefined && {
        time: data.time,
      }),

      ...(data.title !== undefined && {
        title: data.title,
      }),

      ...(data.description !== undefined && {
        description: data.description,
      }),

      ...(data.startLocation !== undefined && {
        startLocation: data.startLocation,
      }),

      ...(data.endLocation !== undefined && {
        endLocation: data.endLocation,
      }),

      ...(data.distanceKm !== undefined && {
        distanceKm: data.distanceKm,
      }),

      ...(data.duration !== undefined && {
        duration: data.duration,
      }),

      ...(data.altitude !== undefined && {
        altitude: data.altitude,
      }),

      ...(data.imageUrls !== undefined && {
        imageUrls: data.imageUrls,
      }),
    },

    select: {
      id: true,
      packageId: true,

      dayNumber: true,

      time: true,
      title: true,
      description: true,

      startLocation: true,
      endLocation: true,

      distanceKm: true,
      duration: true,
      altitude: true,

      imageUrls: true,

      

      updatedAt: true,
    },
  });
};

export const deletePackageItineraryDay = async (
  dayId: string,
) => {
  return prisma.packageItineraryDay.delete({
    where: {
      id: dayId,
    },

    select: {
      id: true,
      dayNumber: true,
      time: true,
    },
  });
};


export const findPackageItineraryDayByNumber = async (
  packageId: string,
  dayNumber: number,
) => {
  return prisma.packageItineraryDay.findFirst({
    where: {
      packageId,
      dayNumber,
    },
    select: {
      id: true,
      dayNumber: true,
      time: true,
    },
  });
};

export const addPackageItineraryDay = async (
  packageId: string,
  input: AddPackageItineraryDayInput & { imageUrls: string[] },
) => {
  return prisma.packageItineraryDay.create({
    data: {
      id: uuidv7(),

      packageId,

      dayNumber: input.dayNumber,
      time: input.time ?? null,
      title: input.title,
      description: input.description,

      startLocation: input.startLocation,
      endLocation: input.endLocation,

      distanceKm: input.distanceKm,
      duration: input.duration,
      altitude: input.altitude,

      imageUrls: input.imageUrls,
    },

    select: {
      id: true,
      packageId: true,

      dayNumber: true,

      time: true,
      title: true,
      description: true,

      startLocation: true,
      endLocation: true,

      distanceKm: true,
      duration: true,
      altitude: true,

      imageUrls: true,


      createdAt: true,
      updatedAt: true,
    },
  });
};

export const countPackageItineraryDays = async (
  packageId: string,
) => {
  return prisma.packageItineraryDay.count({
    where: {
      packageId,
    },
  });
};

export const findRouteForMasterTrek = async (
  routeId: string,
  masterTrekId: string,
) => {
  return prisma.trekRoute.findFirst({
    where: {
      id: routeId,
      masterTrekId,
    },
    select: {
      id: true,
      itineraryType: true,
      ascentDistanceKm: true,
      ascentTime: true,
      descentDistanceKm: true,
      descentTime: true,
    },
  });
};


export const updatePackageInclusions = async (
  packageId: string,
  data: UpdatePackageInclusionsInput,
) => {
  return prisma.package.update({
    where: {
      id: packageId,
    },

    data: {
      participants: data.participants,
      minChildAge: data.minChildAge, maxChildAge: data.maxChildAge,
      defaultAdultPricePaise: data.defaultAdultPrice === undefined ? undefined : toPaise(data.defaultAdultPrice),
      defaultChildPricePaise: data.defaultChildPrice === undefined ? undefined : toPaise(data.defaultChildPrice),
      ...(data.highlights !== undefined && {
        highlights: data.highlights,
      }),
      ...(data.inclusions !== undefined && {
        inclusions: data.inclusions,
      }),

      ...(data.exclusions !== undefined && {
        exclusions: data.exclusions,
      }),

      ...(data.packingList !== undefined && {
        packingList: data.packingList,
      }),

      ...(data.fitnessAndExperienceRequirement !== undefined && {
        fitnessAndExperienceRequirement:
          data.fitnessAndExperienceRequirement,
      }),

      ...(data.defaultPrice !== undefined && {
        defaultPricePaise: toPaise(data.defaultPrice),
      }),

      ...(data.defaultGroupSize !== undefined && {
        defaultGroupSize: data.defaultGroupSize,
      }),
    },

    select: {
      id: true,
      highlights: true,

      inclusions: true,
      exclusions: true,
      packingList: true,

      fitnessAndExperienceRequirement: true,

      defaultPricePaise: true,
      defaultAdultPricePaise: true, defaultChildPricePaise: true,
      participants: true, minChildAge: true, maxChildAge: true,
      defaultGroupSize: true,

      updatedAt: true,
    },
  });
};

export const createPackageSchedule = async (
  packageId: string,
  input: CreatePackageScheduleInput,
) => {
  return prisma.packageSchedule.create({
    data: {
      id: uuidv7(),
      packageId,

      startDate: input.startDate,
      endDate: input.endDate,

      bookingStartDate: input.bookingStartDate,
      bookingEndDate: input.bookingEndDate,

      pricePaise: toPaise(input.price ?? null),
adultPricePaise: toPaise(input.adultPrice ?? null),
childPricePaise: toPaise(input.childPrice ?? null),

            allowPartialPayment:
              input.allowPartialPayment ?? false,
            depositType: input.allowPartialPayment
              ? input.depositType ?? null
              : null,
            depositValue: input.allowPartialPayment
              ? input.depositValue ?? null
              : null,
            balanceDueDaysBeforeStart:
              input.allowPartialPayment
                ? input.balanceDueDaysBeforeStart ?? null
                : null,

currency: input.currency ?? "INR",

      minParticipants: input.minParticipants!,
      maxParticipants: input.maxParticipants!,
      availableSeats: input.maxParticipants!,

      cancellationPolicy: input.cancellationPolicy,
    },
  });
};

export const findPackageSchedules = async (
  packageId: string,
  query: TableQuery,
) => {
  const status = Object.values(ScheduleStatus).find((value) => value === query.search?.toUpperCase());
  const schedules = await prisma.packageSchedule.findMany({
    where: {
      packageId,
      ...(query.search && { OR: [{ id: textMatch(query.search) }, ...(status ? [{ status }] : [])] }),
    },

    ...tableWindow(query),
    orderBy: [{ startDate: "asc" }, { id: "asc" }],
  });
  return withDepartureFigures(schedules);
};

/** Adds what the departure calendar shows: unpaid bookings, revenue and the latest cancellation request. */
export const withDepartureFigures = async <T extends { id: string }>(schedules: T[]) => {
  const scheduleId = { in: schedules.map(row => row.id) };
  const [bookings, requests] = await Promise.all([
    prisma.packageBooking.findMany({
      where: { scheduleId, status: { in: ["PENDING", "CONFIRMED", "COMPLETED"] } },
      select: { scheduleId: true, status: true, payments: { where: { status: "SUCCESS" }, select: { amountPaise: true } } },
    }),
    prisma.departureCancellationRequest.findMany({
      where: { scheduleId },
      orderBy: { createdAt: "asc" },
      select: { id: true, scheduleId: true, status: true, reason: true, reviewNote: true, createdAt: true },
    }),
  ]);
  const latestRequest = new Map(requests.map(({ scheduleId: id, ...request }) => [id, request]));
  const figures = new Map<string, { pending: number; paise: number }>();
  for (const booking of bookings) {
    const totals = figures.get(booking.scheduleId) ?? { pending: 0, paise: 0 };
    if (booking.status === "PENDING") totals.pending++;
    for (const payment of booking.payments) totals.paise += payment.amountPaise;
    figures.set(booking.scheduleId, totals);
  }
  return schedules.map(row => ({
    ...row,
    unpaidBookings: figures.get(row.id)?.pending ?? 0,
    revenue: (figures.get(row.id)?.paise ?? 0) / 100,
    cancellationRequest: latestRequest.get(row.id) ?? null,
  }));
};

export const findPackageScheduleById = async (
  scheduleId: string,
) => {
  return prisma.packageSchedule.findUnique({
    where: {
      id: scheduleId,
    },
  });
};

export const updatePackageSchedule = async (scheduleId: string, input: UpdatePackageScheduleInput) => {
  return prisma.$transaction(async tx => {
    const old = await tx.packageSchedule.findUnique({ where: { id: scheduleId } });
    if (!old) throw new CustomError("Schedule not found", 404);
    let data;
    try { data = normalizeSchedule(input, old); }
    catch (error) { throw new CustomError((error as Error).message, 400); }
    // Lock the parent too, so calendar creates cannot race a moved departure.
    await tx.package.update({ where: { id: old.packageId }, data: { updatedAt: new Date() } });
    const day = new Date(data.startDate); day.setUTCHours(0, 0, 0, 0);
    const next = new Date(day.getTime() + 86400000);
    if (await tx.packageSchedule.count({ where: { packageId: old.packageId, id: { not: scheduleId }, status: { not: "CANCELLED" }, startDate: { gte: day, lt: next } } })) throw new CustomError("A live departure already exists on this day", 409);
    const delta = data.maxParticipants - old.maxParticipants;
    const claim = await tx.packageSchedule.updateMany({ where: { id: scheduleId, updatedAt: old.updatedAt, status: { notIn: ["CANCELLED", "COMPLETED"] }, startDate: { gt: new Date() }, availableSeats: { gte: Math.max(0, -delta) } }, data: { ...data, availableSeats: { increment: delta } } });
    if (claim.count !== 1) throw new CustomError("Departure was booked or changed; reload and retry", 409);
    return (await tx.packageSchedule.findUniqueOrThrow({ where: { id: scheduleId } }));
  });
};

export const updatePackageScheduleType = async (
  packageId: string,
  scheduleType: ScheduleType,
) => {
  return prisma.package.update({
    where: {
      id: packageId,
    },

    data: {
      scheduleType,
    },

    select: {
      id: true,
      scheduleType: true,
      updatedAt: true,
    },
  });
};


export const cancelPackageSchedule = async (
  scheduleId: string,
  cancellationReason: string,
) => {
  return prisma.$transaction(async tx => {
    const blocked = await tx.packageBooking.count({ where: { scheduleId: { in: [scheduleId] }, status: { in: ["PENDING", "CONFIRMED", "COMPLETED"] } } });
    if (blocked) throw new CustomError("Departures with bookings require staff cancellation and refunds", 409);
    const schedules = await tx.packageSchedule.findMany({ where: { id: { in: [scheduleId] } } });
    if (schedules.some(s => s.startDate <= new Date() || ["CANCELLED", "COMPLETED"].includes(s.status))) throw new CustomError("Started, completed or cancelled departures cannot be cancelled", 409);
    return tx.packageSchedule.update({
    where: {
      id: scheduleId,
    },

    data: {
      status: "CANCELLED",
      cancelledAt: new Date(),
      cancellationReason,
    },

    select: {
      id: true,
      packageId: true,
      status: true,
      cancelledAt: true,
      cancellationReason: true,
      updatedAt: true,
    },
  });
  });
};

export const findPackageSchedulesByIds = async (
  packageId: string,
  scheduleIds: string[],
) => {
  return prisma.packageSchedule.findMany({
    where: {
      packageId,
      id: {
        in: scheduleIds,
      },
    },
  });
};

export const bulkCancelPackageSchedules = async (
  packageId: string,
  scheduleIds: string[],
  cancellationReason: string,
) => {
  return prisma.$transaction(async tx => {
    const blocked = await tx.packageBooking.count({ where: { scheduleId: { in: scheduleIds }, status: { in: ["PENDING", "CONFIRMED", "COMPLETED"] } } });
    if (blocked) throw new CustomError("Departures with bookings require staff cancellation and refunds", 409);
    const schedules = await tx.packageSchedule.findMany({ where: { id: { in: scheduleIds } } });
    if (schedules.some(s => s.startDate <= new Date() || ["CANCELLED", "COMPLETED"].includes(s.status))) throw new CustomError("Started, completed or cancelled departures cannot be cancelled", 409);
    return tx.packageSchedule.updateMany({
    where: {
      packageId,
      id: {
        in: scheduleIds,
      },
    },

    data: {
      status: "CANCELLED",
      cancelledAt: new Date(),
      cancellationReason,
    },
  });
  });
};


export const openPackageSchedule = async (
  scheduleId: string,
) => {
  return prisma.packageSchedule.update({
    where: {
      id: scheduleId,
    },

    data: {
      status: "OPEN",
      publishedAt: new Date(),
    },

    select: {
      id: true,
      packageId: true,
      status: true,
      publishedAt: true,
      updatedAt: true,
    },
  });
};

export const findPackageForPublish = async (
  packageId: string,
) => {
  return prisma.package.findUnique({
    where: {
      id: packageId,
    },
    include: {
      itineraryDays: true,
      schedules: true,
    },
  });
};

export const publishPackage = async (
  packageId: string,
  stampPublishedAt: boolean = false,
) => {
  return prisma.package.update({
    where: {
      id: packageId,
    },
    data: {
      status: "PUBLISHED",
      ...(stampPublishedAt && { publishedAt: new Date() }),
    },
    select: {
      id: true,
      title: true,
      status: true,
      updatedAt: true,
    },
  });
};


export const updatePackageEcoRating = async (packageId: string, ecoRating: number | null) => {
  return prisma.package.update({ where: { id: packageId }, data: { ecoRating }, select: { id: true, ecoRating: true } });
};

export const deactivatePackage = async (
  packageId: string,
) => {
  return prisma.package.update({
    where: {
      id: packageId,
    },
    data: {
      status: "INACTIVE",
    },
    select: {
      id: true,
      title: true,
      status: true,
      updatedAt: true,
    },
  });
};


export const findVendorPackages = async (
  userId: string,
  query: GetMyActivitiesQuery,
) => {
  const direction = query.sortBy === "oldest" ? "asc" : "desc";

  // Account scope (team-accounts-checklist.md §2): a team's packages, or the
  // caller's personal ones (teamId null or unset).
  const now = new Date();
  const level = query.teamId ? teamMaxDifficulty(await findTeamLevelMemberTypes(query.teamId)) : null;
  const active = {
    status: "PUBLISHED" as const,
    ...(query.teamId && { masterTrek: { difficulty: { in: DIFFICULTY_ORDER.filter(d => level && reaches(level.maxDifficulty, d)) } } }),
    schedules: { some: { status: "OPEN" as const, startDate: { gt: now }, availableSeats: { gt: 0 }, AND: [
      { OR: [{ bookingStartDate: null }, { bookingStartDate: { isSet: false } }, { bookingStartDate: { lte: now } }] },
      { OR: [{ bookingEndDate: null }, { bookingEndDate: { isSet: false } }, { bookingEndDate: { gte: now } }] },
    ] } },
  };
  const where = {
    AND: [
      query.teamId ? { teamId: query.teamId } : { createdByUserId: userId, OR: [{ teamId: null }, { teamId: { isSet: false } }] },
      ...(query.status ? [{ status: query.status }] : []),
      ...(query.difficulty ? [{ difficulty: query.difficulty }] : []),
      ...(query.minDays || query.maxDays ? [{ durationDays: { ...(query.minDays && { gte: query.minDays }), ...(query.maxDays && { lte: query.maxDays }) } }] : []),
      ...(query.search ? [{ OR: [{ title: textMatch(query.search) }, { location: { name: textMatch(query.search) } }] }] : []),
      ...(query.state === "ACTIVE" ? [active] : query.state === "DRAFT" ? [{ status: "DRAFT" as const }] : query.state === "CLOSED" ? [{ status: "CANCELLED" as const }] : query.state === "INACTIVE" ? [{ status: { in: ["PUBLISHED" as const, "INACTIVE" as const] }, NOT: active }] : []),
    ],
  };

  const [packages, total] = await Promise.all([
    prisma.package.findMany({
      where,

      select: {
        id: true,
        title: true,
        teamId: true,
        galleryImages: true,
        location: { select: { id: true, name: true } },
        distanceKm: true,
        difficulty: true,
        masterTrek: { select: { coverImageUrl: true, maxAltitude: true, difficulty: true } },
        status: true,
        durationDays: true,
        durationHours: true,
        itineraryType: true,
        createdAt: true,

        schedules: {
          where: {
            status: "OPEN",
          },

          orderBy: {
            startDate: "asc",
          },

          select: {
            id: true,
            price: true,
            adultPrice: true,
            childPrice: true,
            currency: true,
            startDate: true,
            endDate: true,
            availableSeats: true,
            maxParticipants: true,
            bookingStartDate: true,
            bookingEndDate: true,
          },
        },
      },

      orderBy: [{ createdAt: direction }, { id: direction }],
      ...tableWindow(query),
    }),

    prisma.package.count({
      where,
    }),
  ]);

  return {
    packages,
    total,
  };
};

export const searchPublicPackages = async (
  query: SearchPackagesQuery,
  now: Date,
) => {
  const {
    search,
    difficulty,
    startDate,
    endDate,
    minPrice,
    maxPrice,
    minDuration,
    maxDuration,
  } = query;


  const priceFilter =
    minPrice !== undefined || maxPrice !== undefined
      ? {
          OR: [
            {
              pricePaise: {
                ...(minPrice !== undefined && {
                  gte: toPaise(minPrice),
                }),
                ...(maxPrice !== undefined && {
                  lte: toPaise(maxPrice),
                }),
              },
            },
            {
              AND: [
                ...(minPrice !== undefined
                  ? [
                      { adultPricePaise: { gte: toPaise(minPrice) } },
                      // A free child does not count as the price (utils/starting-price.ts).
                      { OR: [{ childPricePaise: { gte: toPaise(minPrice) } }, { childPricePaise: 0 }] },
                    ]
                  : []),
                ...(maxPrice !== undefined
                  ? [
                      {
                        OR: [
                          { adultPricePaise: { lte: toPaise(maxPrice) } },
                          { childPricePaise: { gt: 0, lte: toPaise(maxPrice) } },
                        ],
                      },
                    ]
                  : []),
              ],
            },
          ],
        }
      : {};

  const scheduleWhere: any = {
    status: "OPEN",
    availableSeats: {
      gt: 0,
    },
    startDate: {
      gt: now,
      ...(startDate && {
        gte: startDate,
      }),
      ...(endDate && {
        lte: endDate,
      }),
    },
    ...priceFilter,
  };

  const where: any = {
    status: "PUBLISHED",
    visibility: "PUBLIC",

    ...(difficulty && {
      difficulty,
    }),

    ...((minDuration !== undefined || maxDuration !== undefined) && {
      durationDays: {
        ...(minDuration !== undefined && {
          gte: minDuration,
        }),
        ...(maxDuration !== undefined && {
          lte: maxDuration,
        }),
      },
    }),

    ...(search && {
      OR: [
        {
          title: {
            contains: search,
            mode: "insensitive",
          },
        },
        {
          masterTrek: {
            is: {
              name: {
                contains: search,
                mode: "insensitive",
              },
            },
          },
        },
      ],
    }),

    ...((startDate || endDate || minPrice !== undefined || maxPrice !== undefined) && {
      schedules: {
        some: scheduleWhere,
      },
    }),
  };

  const [packages, total] = await Promise.all([
    prisma.package.findMany({
      where,

      select: {
        id: true,
        title: true,
        galleryImages: true,
        difficulty: true,
        durationDays: true,
        durationHours: true,
        itineraryType: true,
        teamId: true,
        masterTrek: { select: { difficulty: true } },

        location: {
          select: {
            id: true,
            name: true,
          },
        },

        createdBy: {
          select: {
            id: true,
            name: true,
            avatarUrl: true,
          },
        },

        reviews: {
          select: {
            rating: true,
          },
        },

        schedules: {
          where: scheduleWhere,

          select: {
            id: true,
            price: true,
            adultPrice: true,
            childPrice: true,
            currency: true,
            startDate: true,
            endDate: true,
            availableSeats: true,
          },

          orderBy: {
            startDate: "asc",
          },
        },
      },

      ...tableWindow(query),

      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    }),

    prisma.package.count({
      where,
    }),
  ]);

  return {
    packages,
    total
  };
};

const openDepartureWhere = (now: Date) => ({
  status: "OPEN" as const, availableSeats: { gt: 0 }, startDate: { gt: now },
  // Staff are deciding whether to cancel it, so it takes no bookings.
  cancellationRequests: { none: { status: "PENDING" as const } },
  OR: [{ bookingEndDate: null }, { bookingEndDate: { isSet: false } }, { bookingEndDate: { gte: now } }],
});
const publicDepartureFields = {
          id: true,

          startDate: true,
          endDate: true,

          bookingStartDate: true,
          bookingEndDate: true,

          price: true,
          adultPrice: true,
          childPrice: true,
          currency: true,


          minParticipants: true,
          maxParticipants: true,
          availableSeats: true,

          cancellationPolicy: true,
        } as const;

export const publicDeparturePage = async (packageId: string, from: string | undefined, months: number) => {
  const now = new Date();
  const start = from ? new Date(from + "T00:00:00Z") : now;
  const end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + months, 1));
  const pkg = await prisma.package.findFirst({ where: { id: packageId, status: "PUBLISHED", visibility: "PUBLIC" }, select: { id: true } });
  if (!pkg) return null;
  const where = { ...openDepartureWhere(now), packageId, package: { status: "PUBLISHED" as const, visibility: "PUBLIC" as const } };
  const [schedules, next] = await Promise.all([
    prisma.packageSchedule.findMany({ where: { ...where, startDate: { gt: now, gte: start, lt: end } }, select: publicDepartureFields, orderBy: [{ startDate: "asc" }, { id: "asc" }] }),
    prisma.packageSchedule.findFirst({ where: { ...where, startDate: { gt: now, gte: end } }, select: { startDate: true }, orderBy: { startDate: "asc" } }),
  ]);
  return { schedules, nextFrom: next ? next.startDate.toISOString().slice(0, 7) + "-01" : null };
};

export const findPublicPackageDetail = async (
  packageId: string,
) => {
  const now = new Date();

  return prisma.package.findFirst({
    where: {
      id: packageId,
      status: "PUBLISHED",
      visibility: "PUBLIC",
    },

    select: {
      id: true,
      teamId: true, participants: true, minChildAge: true, maxChildAge: true, ecoRating: true,
      highlights: true,
      publishedAt: true,
      route: { select: { name: true } },
      tags: { select: { slug: true, label: true, kind: true, isActive: true } },
      reviews: { select: { rating: true } },
      ascentDistanceKm: true,
      ascentTime: true,
      descentDistanceKm: true,
      descentTime: true,

      title: true,
      description: true,

      galleryImages: true,

      difficulty: true,
      durationDays: true,
      durationHours: true,
      itineraryType: true,
      distanceKm: true,

      inclusions: true,
      exclusions: true,
      packingList: true,

      fitnessAndExperienceRequirement: true,

      meetingPoint: true,
      instructions: true,

      location: {
        select: {
          id: true,
          name: true,
        },
      },

      createdBy: {
        select: {
          id: true,
          name: true,
          avatarUrl: true,
          // Links the trek-leader card to the public host page.
          vendorProfile: { select: { id: true, verificationStatus: true } },
        },
      },

      itineraryDays: {
        orderBy: {
          dayNumber: "asc",
        },

        select: {
          id: true,
          dayNumber: true,
          time: true,
          title: true,
          description: true,

          startLocation: true,
          endLocation: true,

          distanceKm: true,
          duration: true,
          altitude: true,

          imageUrls: true,
        },
      },

      schedules: {
        where: openDepartureWhere(now),
        orderBy: [{ startDate: "asc" }, { id: "asc" }],
        select: publicDepartureFields,
      },

      masterTrek: {
        select: {
          name: true,
          locationId: true,

          overview: true,
          howToReach: true,

          fitnessInfo: true,
          safetyInfo: true,
          permitInfo: true,
          sustainabilityInfo: true,

          bestSeason: true,
          beginnerFriendly: true,
          difficulty: true,

          maxAltitude: true,


        },
      },
    },
  });
}; 


export const findPublicPackagesByLocationIds = async (
  locationIds: string[],
  query: TableQuery & { page: number },
) => {
  const now = new Date();

  const where = {
    status: "PUBLISHED" as const,
    visibility: "PUBLIC" as const,
    ...(query.search && { OR: [{ title: textMatch(query.search) }, { masterTrek: { name: textMatch(query.search) } }] }),

    locationId: {
      in: locationIds,
    },
  };

  const [packages, total] = await Promise.all([
    prisma.package.findMany({
      where,

      ...tableWindow(query),

      orderBy: [{ createdAt: "desc" }, { id: "desc" }],

      select: {
        id: true,
        title: true,
        galleryImages: true,
        difficulty: true,
        durationDays: true,
        durationHours: true,
        itineraryType: true,
        teamId: true,
        masterTrek: { select: { difficulty: true } },

        location: {
          select: {
            id: true,
            name: true,
          },
        },

        createdBy: {
          select: {
            id: true,
            name: true,
            avatarUrl: true,
          },
        },

        schedules: {
          where: {
            status: "OPEN",
            startDate: {
              gt: now,
            },
            availableSeats: {
              gt: 0,
            },
          },

          orderBy: {
            startDate: "asc",
          },

          select: {
            price: true,
            adultPrice: true,
            childPrice: true,
            currency: true,
          },
        },
      },
    }),

    prisma.package.count({
      where,
    }),
  ]);

  return {
    packages,
    total,
  };
};


export const findLocationAndDescendantIds = async (
  locationId: string,
): Promise<string[]> => {
  // Backfilled locations: one indexed query on ancestorIds
  // (location-lookup-checklist.md §5); otherwise walk down level by level.
  const root = await prisma.location.findUnique({
    where: { id: locationId },
    select: { depth: true },
  });

  if (root?.depth != null) {
    const descendants = await prisma.location.findMany({
      where: { ancestorIds: { has: locationId } },
      select: { id: true },
    });

    return [locationId, ...descendants.map((location) => location.id)];
  }

  const locationIds = new Set([locationId]);
  let currentLevelIds: string[] = [locationId];

  while (currentLevelIds.length > 0) {
    const children = await prisma.location.findMany({
      where: {
        parentId: {
          in: currentLevelIds,
        },
      },
      select: {
        id: true,
      },
    });

    const childIds = children.map((location) => location.id).filter((id) => !locationIds.has(id));

    if (childIds.length === 0) {
      break;
    }

    for (const id of childIds) locationIds.add(id);
    currentLevelIds = childIds;
  }

  return [...locationIds];
};


type EarliestDeparture = { packageId: string; startDate: Date };

/** "Popular": most confirmed bookings on departures in the next 60 days, then soonest. */
const POPULAR_DEPARTURE_DAYS = 60;

const byPopularity = async (departures: EarliestDeparture[], now: Date) => {
  const until = new Date(now.getTime() + POPULAR_DEPARTURE_DAYS * 24 * 60 * 60 * 1000);
  const counts = await prisma.packageBooking.groupBy({
    by: ["scheduleId"],
    where: { status: "CONFIRMED", schedule: { startDate: { gte: now, lte: until } } },
    _count: { _all: true },
  });
  const packageOf = new Map(
    (await findSchedulesWithTrek(counts.map(({ scheduleId }) => scheduleId))).map(({ id, packageId }) => [id, packageId]),
  );
  const bookings = new Map<string, number>();
  for (const { scheduleId, _count } of counts) {
    const packageId = packageOf.get(scheduleId);
    if (packageId) bookings.set(packageId, (bookings.get(packageId) ?? 0) + _count._all);
  }

  return [...departures].sort((a, b) =>
    (bookings.get(b.packageId) ?? 0) - (bookings.get(a.packageId) ?? 0) ||
    a.startDate.getTime() - b.startDate.getTime() ||
    a.packageId.localeCompare(b.packageId));
};

export const findUpcomingDepartures = async (query: UpcomingDeparturesQuery) => {
  const nameFilter = { contains: query.search, mode: "insensitive" as const };
  const now = new Date();
  const popular = query.sort === "popular";
  const where = {
    status: "OPEN" as const,
    startDate: { gte: now },
    availableSeats: { gt: 0 },
    cancellationRequests: { none: { status: "PENDING" as const } },
    package: {
      status: "PUBLISHED" as const,
      visibility: "PUBLIC" as const,
      masterTrek: { status: "ACTIVE" as const },
      ...(query.search && { OR: [
        { title: nameFilter },
        { masterTrek: { name: nameFilter } },
        { location: { name: nameFilter } },
      ] }),
    },
  };

  // Page the earliest eligible date per package, so later schedules cannot
  // reintroduce a package that was already returned on an earlier page.
  const cursorDate = query.cursor && new Date(query.cursor.key);
  const groups = await prisma.packageSchedule.groupBy({
    by: ["packageId"],
    where,
    _min: { startDate: true },
    // Popularity ranks every package, so it can only be paged after ranking.
    ...(query.cursor && !popular && { having: { OR: [
      { startDate: { _min: { gt: cursorDate } } },
      { startDate: { _min: { equals: cursorDate } }, packageId: { gt: query.cursor.id } },
    ] } }),
    orderBy: [{ _min: { startDate: "asc" } }, { packageId: "asc" }],
    ...(!popular && { take: query.limit + 1 }),
  });

  let departures: EarliestDeparture[] = groups.map((group) => ({
    packageId: group.packageId, startDate: group._min!.startDate!,
  }));
  if (popular && departures.length) {
    departures = await byPopularity(departures, now);
    const last = query.cursor ? departures.findIndex(({ packageId }) => packageId === query.cursor!.id) : -1;
    if (query.cursor && last === -1) return [];
    departures = departures.slice(last + 1, last + 2 + query.limit);
  }
  if (!departures.length) return [];

  const schedules = await prisma.packageSchedule.findMany({
    where: { ...where, OR: departures },
    distinct: ["packageId"],
    orderBy: [{ startDate: "asc" }, { packageId: "asc" }, { id: "asc" }],
    select: {
      id: true,
      startDate: true,
      endDate: true,
      price: true,
      adultPrice: true,
      childPrice: true,
      currency: true,
      availableSeats: true,
      maxParticipants: true,

      package: {
        select: {
          id: true,
          title: true,
          galleryImages: true,
          difficulty: true,
          durationDays: true,
          durationHours: true,
          itineraryType: true,
          distanceKm: true,
          teamId: true,
          reviews: { select: { rating: true } },

          location: {
            select: {
              id: true,
              name: true,
            },
          },

          createdBy: {
            select: {
              id: true,
              name: true,
              avatarUrl: true,
              vendorProfile: { select: { id: true, verificationStatus: true } },
            },
          },

          masterTrek: {
            select: {
              id: true,
              name: true,
              coverImageUrl: true,
              slug: true,
              distanceKm: true,
              maxAltitude: true,
              difficulty: true,
            },
          },
        },
      },
    },
  });
  const rank = new Map(departures.map(({ packageId }, index) => [packageId, index]));

  return schedules.sort((a, b) => rank.get(a.package.id)! - rank.get(b.package.id)!);
};



export const completePackageScheduleAndBookings = async (
  packageId: string,
  scheduleId: string,
): Promise<
  CompletePackageScheduleResponse["schedule"] & {
    completedBookings: number;
  }
> => {
  return prisma.$transaction(async (tx) => {
  
    const packageData = await tx.package.findUnique({
      where: {
        id: packageId,
      },

      select: {
        id: true,
        createdByUserId: true,
        teamId: true,

        title: true,
        difficulty: true,
        durationDays: true,
        galleryImages: true,

        masterTrek: {
          select: {
            maxAltitude: true,
          },
        },
      },
    });

    if (!packageData) {
      throw new Error("PACKAGE_NOT_FOUND");
    }

    // Complete the schedule
    const schedule = await tx.packageSchedule.update({
      where: {
        id: scheduleId,
      },

      data: {
        status: "COMPLETED",
      },

      select: {
        id: true,
        packageId: true,
        status: true,
        startDate: true,
        endDate: true,
        updatedAt: true,
      },
    });

    
    const bookings = await tx.packageBooking.updateMany({
      where: {
        scheduleId,
        status: "CONFIRMED",
      },

      data: {
        status: "COMPLETED",
      },
    });

    if (!packageData.title) {
  throw new Error("PACKAGE_TITLE_REQUIRED");
}

    
    if (packageData.teamId) {
      await tx.teamExperience.create({
        data: {
          id: uuidv7(),

          teamId: packageData.teamId,
          packageId: packageData.id,
          scheduleId: schedule.id,

          trekName: packageData.title,
          difficulty: packageData.difficulty,
          completedAt: schedule.endDate,
          duration: packageData.durationDays,
          altitude:
            packageData.masterTrek?.maxAltitude ?? null,

          imageUrls:
            packageData.galleryImages ?? [],
        },
      });
    } else {
      
      const existingExperience =
        await tx.userExperience.findFirst({
          where: {
            scheduleId: schedule.id,
          },

          select: {
            id: true,
          },
        });

      if (!existingExperience) {
        await tx.userExperience.create({
          data: {
            id: uuidv7(),

            userId:
              packageData.createdByUserId,

             description: `Completed ${packageData.title} trek through the platform.`,

            trekName:
              packageData.title,

            difficulty:
              packageData.difficulty,

            roleDuringTrek:
              "TREK_LEADER",

            completedAt:
              schedule.endDate,

            duration:
              packageData.durationDays,

            altitude:
              packageData.masterTrek?.maxAltitude ??
              null,

            proofUrl: null,

            verificationStatus:
              "APPROVED",

            source:
              "PLATFORM",

            packageId:
              packageData.id,

            scheduleId:
              schedule.id,
          },
        });
      }
    }

    return {
      id: schedule.id,
      packageId: schedule.packageId,
      status: "COMPLETED",
      startDate: schedule.startDate,
      endDate: schedule.endDate,
      updatedAt: schedule.updatedAt,
      completedBookings: bookings.count,
    };
  });
};



export const findPackageScheduleForCompletion = async (
  packageId: string,
  scheduleId: string,
) => {
  return prisma.packageSchedule.findFirst({
    where: {
      id: scheduleId,
      packageId,
    },
    select: {
      id: true,
      packageId: true,
      startDate: true,
      endDate: true,
      status: true,
      updatedAt: true,
      package: {
        select: {
          createdByUserId: true,
          teamId: true,
        },
      },
    },
  });
};


/** durationDays follows the itinerary (package-create-checklist.md §5); single-day counts as 1. */
export const syncPackageDurationDays = async (packageId: string, itineraryType: ItineraryType) => {
  const days = await prisma.packageItineraryDay.count({ where: { packageId } });

  return prisma.package.update({
    where: { id: packageId },
    data: itineraryDuration(itineraryType, days),
    select: { id: true, durationDays: true },
  });
};

/** Photos of every route day of a master trek: templates a vendor may reuse. */
export const findMasterTrekRouteImageUrls = async (masterTrekId: string): Promise<string[]> => {
  const days = await prisma.trekItineraryDay.findMany({
    where: { route: { masterTrekId } },
    select: { imageUrls: true },
  });

  return days.flatMap((day) => day.imageUrls);
};

/** Image URLs already on a package's itinerary days. */
export const findPackageItineraryImageUrls = async (packageId: string): Promise<string[]> => {
  const days = await prisma.packageItineraryDay.findMany({
    where: { packageId },
    select: { imageUrls: true },
  });

  return days.flatMap((day) => day.imageUrls);
};

/** A package as its owner (or team, or staff) edits it: package-create-checklist.md §1. */
export const findPackageForOwner = async (packageId: string) => {
  return prisma.package.findUnique({
    where: { id: packageId },
    select: {
      id: true,
      status: true,
      createdByUserId: true,
      teamId: true,
      routeId: true,
      masterTrekId: true,
      title: true,
      description: true,
      galleryImages: true,
      locationId: true,
      location: { select: { id: true, name: true, type: true } },
      difficulty: true,
      distanceKm: true,
      durationDays: true,
      durationHours: true,
      itineraryType: true,
      ascentDistanceKm: true,
      ascentTime: true,
      descentDistanceKm: true,
      descentTime: true,
      highlights: true,
      inclusions: true,
      exclusions: true,
      packingList: true,
      fitnessAndExperienceRequirement: true,
      defaultPricePaise: true,
      defaultAdultPricePaise: true, defaultChildPricePaise: true,
      participants: true, minChildAge: true, maxChildAge: true,
      defaultGroupSize: true,
      publishedAt: true,
      createdAt: true,
      updatedAt: true,
      route: { select: { id: true, name: true } },
      masterTrek: {
        select: {
          id: true,
          name: true,
          slug: true,
          difficulty: true,
          durationDays: true,
          durationHours: true,
          distanceKm: true,
          maxAltitude: true,
          locationId: true,
          coverImageUrl: true,
        },
      },
      itineraryDays: {
        orderBy: { dayNumber: "asc" },
        select: {
          id: true,
          dayNumber: true,
          time: true,
          title: true,
          description: true,
          startLocation: true,
          endLocation: true,
          distanceKm: true,
          duration: true,
          altitude: true,
          imageUrls: true,
        },
      },
      _count: { select: { schedules: true } },
    },
  });
};

/** A package's itinerary items, for validating stops against its type. */
export const findPackageItineraryItems = async (packageId: string) => {
  return prisma.packageItineraryDay.findMany({
    where: { packageId },
    select: { id: true, dayNumber: true, time: true },
  });
};
