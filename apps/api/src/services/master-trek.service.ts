import { getLocationContextService } from "./location.service.js";
import type { LocationContext } from "../types/location.js";
import {
  findLocationById,
  createActivity,
  createMasterTrekRepo,
  addTrekToActivities,
  updateMasterTrekRepo,
  getCompleteMasterTrek,
  findMasterTrekById,
  getMasterTrekByIdAdmin,
  deleteMasterTrekById,
  getAllMasterTreksAdmin,
  countMasterTreksByStatus,
  getAllMasterTreksVendor,
  getMasterTrekByIdVendor,
  getAllMasterTreksUser,
  getMasterTrekByIdUser,
  getMasterTrekBySlugUser,
} from "../repositories/master-trek.repository.js";

import type { CreateMasterTrekRequest, GetAllMasterTreksResponse, GetAllMasterTreksUserResponse, GetAllMasterTreksVendorResponse, MasterTrekByIdResponse, MasterTrekUserListItemResponse, MasterTrekUserResponse, MasterTrekVendorResponse, UpdateMasterTrekRequest } from "../types/index.js";
import { logger } from "../utils/logger.js";
import { CustomError } from "../utils/custom-error.js";
import { resolveTrekMedia } from "./staff-media.service.js";
import type { MasterTrek, TrekStatus } from "@mono/database";
import { uuidv7 } from "uuidv7";


export const createMasterTrek = async (
  input: CreateMasterTrekRequest,
  userId: string,
): Promise<MasterTrek> => {
  try {
    const data = await resolveTrekMedia(input);

    if (!data.coverImageUrl) {
      throw new CustomError("Send coverImageUrl or coverImageMediaId", 400);
    }

    const location = await findLocationById(
      data.locationId,
    );

    if (!location) {
      throw new CustomError(
        "Invalid trek location",
        400,
      );
    }

    const trekActivities = await Promise.all(
      data.activities.map((activity) =>
        createActivity(
          uuidv7(),
          activity.name,
          activity.description,
          activity.iconUrl,
        ),
      ),
    );

    const trekActivityIds = trekActivities.map(
      (activity) => activity.id,
    );

    const routes = await Promise.all(
      data.routes.map(async (route) => {
        const itineraryDays = await Promise.all(
          route.itineraryDays.map(
            async (day) => {
              const activities =
                await Promise.all(
                  day.activities.map(
                    (activity) =>
                      createActivity(
                        uuidv7(),
                        activity.name,
                        activity.description,
                        activity.iconUrl,
                      ),
                  ),
                );

              return {
                id: uuidv7(),
                dayNumber: day.dayNumber,
                time: day.time ?? null,
                title: day.title,
                description:
                  day.description,
                startLocation:
                  day.startLocation,
                endLocation:
                  day.endLocation,
                distanceKm:
                  day.distanceKm,
                duration: day.duration,
                altitude: day.altitude,
                imageUrls: day.imageUrls,
                activityIds:
                  activities.map(
                    (activity) =>
                      activity.id,
                  ),
              };
            },
          ),
        );

        return {
          id: uuidv7(),
          name: route.name,
          description:
            route.description,
          distanceKm:
            route.distanceKm,
          difficulty:
            route.difficulty,
          elevationGain:
            route.elevationGain,
          ascentTime:
            route.ascentTime,
          descentTime:
            route.descentTime,
          ascentDistanceKm: route.ascentDistanceKm,
          descentDistanceKm: route.descentDistanceKm,
          startPoint:
            route.startPoint,
          endPoint:
            route.endPoint,
          isPopular:
            route.isPopular,
          isDefault:
            route.isDefault,
          itineraryType: route.itineraryType,

          itineraryDays: {
            create: itineraryDays,
          },
        };
      }),
    );

    const trek =
      await createMasterTrekRepo({
        id: uuidv7(),

        name: data.name,

        slug: data.name
          .toLowerCase()
          .trim()
          .replace(
            /[^a-z0-9]+/g,
            "-",
          )
          .replace(
            /^-|-$/g,
            "",
          ),

        shortDescription:
          data.shortDescription,
        description:
          data.description,
        tagline: data.tagline,
        summary: data.summary ?? null,
        highlights: data.highlights ?? [],
        isFeatured: data.isFeatured ?? false,
        featuredRank: data.featuredRank ?? null,
        featuredUpdatedAt: data.isFeatured ? new Date() : null,

        difficulty:
          data.difficulty,
        durationDays:
          data.durationDays,
        durationHours: data.durationHours ?? null,
        maxAltitude:
          data.maxAltitude,
        distanceKm:
          data.distanceKm,
        distinctRoutes:
          data.distinctRoutes,

        locationId:
          data.locationId,

        latitude:
          data.latitude,
        longitude:
          data.longitude,

        bestSeason:
          data.bestSeason,
        beginnerFriendly:
          data.beginnerFriendly,

        overview:
          data.overview,
        howToReach:
          data.howToReach,
        fitnessInfo:
          data.fitnessInfo,
        safetyInfo:
          data.safetyInfo,
        permitInfo:
          data.permitInfo,
        sustainabilityInfo:
          data.sustainabilityInfo,

        coverImageUrl:
          data.coverImageUrl,
        videoUrl:
          data.videoUrl,
        galleryImages:
          data.galleryImages ?? [],

        status:
          data.status,

        createdById:
          userId,

        activityIds:
          trekActivityIds,

        routes: {
          create: routes,
        },

        faqs: {
          create: data.faqs.map((faq, index) => ({
            id: uuidv7(),
            question: faq.question,
            answer: faq.answer,
            order: faq.order ?? index,
          })),
        },
      });

    await addTrekToActivities(
      trekActivityIds,
      trek.id,
    );


    return trek;
  } catch (error) {
    if (error instanceof CustomError) {
      throw error;
    }

    logger.error({ error }, "Failed to create master trek");

    throw new CustomError(
      "Failed to create trek",
      500,
    );
  }
};


export const updateMasterTrekService = async (
  trekId: string,
  input: UpdateMasterTrekRequest,
): Promise<MasterTrekByIdResponse> => {
  try {
    const data = await resolveTrekMedia(input);

    const existing =
      await findMasterTrekById(trekId);

    if (!existing) {
      throw new CustomError(
        "Trek not found",
        404,
      );
    }

    if (data.locationId !== undefined) {
      const location =
        await findLocationById(
          data.locationId,
        );

      if (!location) {
        throw new CustomError(
          "Invalid trek location",
          400,
        );
      }
    }

    const {
      activities,
      routes,
      faqs,
      ...trekData
    } = data;

    let activityIds:
      | string[]
      | undefined;

    if (activities !== undefined) {
      const result =
        await Promise.all(
          activities.map((activity) =>
            createActivity(
              uuidv7(),
              activity.name,
              activity.description,
              activity.iconUrl,
            ),
          ),
        );

      activityIds = result.map(
        (activity) => activity.id,
      );
    }

    const builtRoutes =
      routes !== undefined
        ? await Promise.all(
          routes.map(
            async (route) => {
              const itineraryDays =
                await Promise.all(
                  route.itineraryDays.map(
                    async (day) => {
                      const activities =
                        await Promise.all(
                          day.activities.map(
                            (activity) =>
                              createActivity(
                                uuidv7(),
                                activity.name,
                                activity.description,
                                activity.iconUrl,
                              ),
                          ),
                        );

                      return {
                        id: uuidv7(),
                        dayNumber:
                          day.dayNumber,
                time: day.time ?? null,
                        title:
                          day.title,
                        description:
                          day.description,
                        startLocation:
                          day.startLocation,
                        endLocation:
                          day.endLocation,
                        distanceKm:
                          day.distanceKm,
                        duration:
                          day.duration,
                        altitude:
                          day.altitude,
                          imageUrls: day.imageUrls,
                        activityIds:
                          activities.map(
                            (activity) =>
                              activity.id,
                          ),
                      };
                    },
                  ),
                );

              return {
                id: uuidv7(),
                name: route.name,
                description:
                  route.description,
                distanceKm:
                  route.distanceKm,
                difficulty:
                  route.difficulty,
                elevationGain:
                  route.elevationGain,
                ascentTime:
                  route.ascentTime,
                descentTime:
                  route.descentTime,
                ascentDistanceKm: route.ascentDistanceKm,
                descentDistanceKm: route.descentDistanceKm,
                startPoint:
                  route.startPoint,
                endPoint:
                  route.endPoint,
                isPopular:
                  route.isPopular,
                isDefault:
                  route.isDefault,
          itineraryType: route.itineraryType,

                itineraryDays: {
                  create:
                    itineraryDays,
                },
              };
            },
          ),
        )
        : undefined;

    const trek =
      await updateMasterTrekRepo(
        trekId,
        {
          ...trekData,
          ...(trekData.isFeatured !== undefined && {
            featuredUpdatedAt: new Date(),
          }),

           ...(data.name !== undefined &&
        data.name !== existing.name && {
          slug: data.name
            .toLowerCase()
            .trim()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, ""),
        }),

          ...(activityIds && {
            activityIds,
          }),

          ...(builtRoutes && {
            routes: {
              create: builtRoutes,
            },
          }),

          ...(faqs !== undefined && {
            faqs: {
              deleteMany: {},
              create: faqs.map((faq, index) => ({
                id: uuidv7(),
                question: faq.question,
                answer: faq.answer,
                order: faq.order ?? index,
              })),
            },
          }),
        },
        { replaceRoutes: builtRoutes !== undefined },
      );


    const updatedTrek =
      await getCompleteMasterTrek(
        trek.id,
      );


    if (!updatedTrek) {
      throw new CustomError(
        "Trek not found after update",
        404,
      );
    }

    return updatedTrek;

  } catch (error) {
    if (error instanceof CustomError) {
      throw error;
    }

    logger.error({ error }, "Failed to update master trek");

    throw new CustomError(
      "Failed to update trek",
      500,
    );
  }
};


export const getMasterTrekByIdAdminService = async (
  trekId: string,
): Promise<MasterTrekByIdResponse | null> => {
  const trek =
    await getMasterTrekByIdAdmin(trekId);

  if (!trek) {
    throw new CustomError(
      "Trek not found",
      404,
    );
  }

  return trek;
};


export const deleteMasterTrekService = async (
  trekId: string,
) => {
  const existing =
    await findMasterTrekById(trekId);

  if (!existing) {
    throw new CustomError(
      "Trek not found",
      404,
    );
  }

  await deleteMasterTrekById(trekId);

  return {
    id: trekId,
  };
};


export const getAllMasterTreksAdminService = async (
  limit: number,
  cursor?: string,
  search?: string,
  status?: TrekStatus,
): Promise<GetAllMasterTreksResponse> => {
  const [treks, counts] = await Promise.all([
    getAllMasterTreksAdmin(limit, cursor, search, status),
    countMasterTreksByStatus(search),
  ]);

  const hasNextPage =
    treks.length > limit;

  const data = hasNextPage
    ? treks.slice(0, limit)
    : treks;

  const nextCursor =
    hasNextPage && data.length > 0
      ? data[data.length - 1].id
      : null;

  return {
    treks: data,
    nextCursor,
    hasNextPage,
    counts: { DRAFT: 0, ACTIVE: 0, INACTIVE: 0, ARCHIVED: 0, ...counts },
  };
};


export const getAllMasterTreksVendorService = async (
  limit: number,
  cursor?: string,
  search?: string,
): Promise<GetAllMasterTreksVendorResponse> => {
  const [treks, counts] = await Promise.all([
    getAllMasterTreksVendor(limit, cursor, search),
    countMasterTreksByStatus(search),
  ]);

  const hasNextPage =
    treks.length > limit;

  const data = hasNextPage
    ? treks.slice(0, limit)
    : treks;

  const nextCursor =
    hasNextPage && data.length > 0
      ? data[data.length - 1].id
      : null;

  return {
    treks: data,
    nextCursor,
    hasNextPage,
    counts: { active: counts.ACTIVE ?? 0, inactive: counts.INACTIVE ?? 0 },
  };
};


export const getMasterTrekByIdVendorService = async (
  trekId: string,
): Promise<MasterTrekVendorResponse> => {
  const trek =
    await getMasterTrekByIdVendor(trekId);

  if (!trek) {
    throw new CustomError(
      "Trek not found",
      404,
    );
  }

  return trek;
};


export const getAllMasterTreksUserService = async (
  limit: number,
  cursor?: string,
  search?: string,
): Promise<GetAllMasterTreksUserResponse> => {
  const treks =
    await getAllMasterTreksUser(
      limit,
      cursor,
      search,
    );

  const hasNextPage =
    treks.length > limit;

  const data = hasNextPage
    ? treks.slice(0, limit)
    : treks;

  const nextCursor =
    hasNextPage && data.length > 0
      ? data[data.length - 1].id
      : null;

  const formattedTreks: MasterTrekUserListItemResponse[] = data.map((trek) => {
    let startingPrice: number | null = null;
    let currency: string | null = null;

    for (const pkg of trek.packages) {
      for (const schedule of pkg.schedules) {
        const displayPrice =
          schedule.price !== null
            ? schedule.price
            : schedule.adultPrice !== null &&
                schedule.childPrice !== null
              ? Math.min(
                  schedule.adultPrice,
                  schedule.childPrice,
                )
              : null;

        if (displayPrice !== null) {
          if (startingPrice === null || displayPrice < startingPrice) {
            startingPrice = displayPrice;
            currency = schedule.currency;
          }
        }
      }
    }

    return {
      ...trek,
      startingPrice,
      currency,
    };
  });

  return {
    treks: formattedTreks,
    nextCursor,
    hasNextPage,
  };
};


export const getMasterTrekBySlugUserService = async (
  slug: string,
): Promise<MasterTrekUserResponse & LocationContext> => {
  const trek = await getMasterTrekBySlugUser(slug);

  if (!trek || trek.status !== "ACTIVE") {
    throw new CustomError(
      "Trek not found",
      404,
    );
  }

  let startingPrice: number | null = null;
  let currency: string | null = null;

  for (const pkg of trek.packages) {
    for (const schedule of pkg.schedules) {
      const displayPrice =
        schedule.price !== null
          ? schedule.price
          : schedule.adultPrice !== null &&
              schedule.childPrice !== null
            ? Math.min(
                schedule.adultPrice,
                schedule.childPrice,
              )
            : null;

      if (displayPrice !== null) {
        if (startingPrice === null || displayPrice < startingPrice) {
          startingPrice = displayPrice;
          currency = schedule.currency;
        }
      }
    }
  }

  const locationContext = await getLocationContextService(trek.locationId);

  return {
    ...trek,
    startingPrice,
    currency,
    ...locationContext,
  };
};

export const getMasterTrekByIdUserService = async (
  trekId: string,
): Promise<MasterTrekUserResponse & LocationContext> => {
  const trek = await getMasterTrekByIdUser(trekId);

  if (!trek || trek.status !== "ACTIVE") {
    throw new CustomError(
      "Trek not found",
      404,
    );
  }

  let startingPrice: number | null = null;
  let currency: string | null = null;

  for (const pkg of trek.packages) {
    for (const schedule of pkg.schedules) {
      const displayPrice =
        schedule.price !== null
          ? schedule.price
          : schedule.adultPrice !== null &&
              schedule.childPrice !== null
            ? Math.min(
                schedule.adultPrice,
                schedule.childPrice,
              )
            : null;

      if (displayPrice !== null) {
        if (startingPrice === null || displayPrice < startingPrice) {
          startingPrice = displayPrice;
          currency = schedule.currency;
        }
      }
    }
  }

  const locationContext = await getLocationContextService(trek.locationId);

  return {
    ...trek,
    startingPrice,
    currency,
    ...locationContext,
  };
};
