import { type TableQuery } from "../utils/table-page.js";
import type { MasterTrekAdminListQuery } from "../validators/master-trek.validator.js";
import * as TrekCardService from "../services/trek-card.service.js";
import type { Context } from "hono";
import ApiResponse from "../utils/api-response.js";
import { CustomError } from "../utils/custom-error.js";
import * as MasterTrekService from "../services/master-trek.service.js"
import * as WeatherService from "../services/weather.service.js";
import { logger } from "../utils/logger.js";
import type { CreateMasterTrekRequest, UpdateMasterTrekRequest } from "../types/index.js";


export const createMasterTrek = async (
    c: Context,
): Promise<Response> => {
    try {
        const body = await c.req.json<CreateMasterTrekRequest>();

        const userId = c.get("userId");

        const result = await MasterTrekService.createMasterTrek(
            body,
            userId,
        );

        logger.info(
            { trekId: result.id, userId },
            "Master trek created successfully",
        );

        return ApiResponse.success(
            "Trek created successfully",
            result,
            201,
        ).send(c);
    } catch (error) {
       console.error("CREATE MASTER TREK ORIGINAL ERROR:", error);
        logger.error(
            { error },
            "Failed to create master trek",
        );

        if (error instanceof CustomError) {
            return ApiResponse.error(
                error.message,
                error.statusCode,
            ).send(c);
        }

        return ApiResponse.error(
            "Failed to create trek",
            500,
        ).send(c);
    }
};


export const updateMasterTrek = async (
  c: Context,
): Promise<Response> => {
  try {
    const trekId = c.req.param("id");

    if (!trekId) {
      logger.warn(
        "Master trek update attempted without trek id",
      );

      return ApiResponse.error(
        "Trek ID is required",
        400,
      ).send(c);
    }

    const body =
      await c.req.json<UpdateMasterTrekRequest>();

    const result =
      await MasterTrekService.updateMasterTrekService(
        trekId,
        body,
      );

    logger.info(
      { trekId },
      "Master trek updated successfully",
    );

    return ApiResponse.success(
      "Trek updated successfully",
      result,
      200,
    ).send(c);
  } catch (error) {
    logger.error(
      { error },
      "Failed to update master trek",
    );

    if (error instanceof CustomError) {
      return ApiResponse.error(
        error.message,
        error.statusCode,
      ).send(c);
    }

    return ApiResponse.error(
      "Failed to update trek",
      500,
    ).send(c);
  }
};

export const getMasterTrekByIdAdmin = async (
  c: Context,
): Promise<Response> => {
  try {
    const trekId = c.req.param("id");

    if (!trekId) {
      logger.warn(
        "Admin master trek fetch attempted without trek id",
      );

      return ApiResponse.error(
        "Trek ID is required",
        400,
      ).send(c);
    }

    const result =
      await MasterTrekService.getMasterTrekByIdAdminService(
        trekId,
      );

    logger.info(
      { trekId },
      "Master trek fetched successfully for admin",
    );

    return ApiResponse.success(
      "Trek fetched successfully",
      result,
      200,
    ).send(c);
  } catch (error) {
    logger.error(
      { error },
      "Failed to fetch master trek for admin",
    );

    if (error instanceof CustomError) {
      return ApiResponse.error(
        error.message,
        error.statusCode,
      ).send(c);
    }

    return ApiResponse.error(
      "Failed to fetch trek",
      500,
    ).send(c);
  }
};


export const deleteMasterTrek = async (
  c: Context,
): Promise<Response> => {
  try {
    const trekId = c.req.param("id");

    if (!trekId) {
      logger.warn(
        "Master trek delete attempted without trek id",
      );

      return ApiResponse.error(
        "Trek ID is required",
        400,
      ).send(c);
    }

    const result =
      await MasterTrekService.deleteMasterTrekService(
        trekId,
      );

    logger.info(
      { trekId },
      "Master trek deleted successfully",
    );

    return ApiResponse.success(
      "Trek deleted successfully",
      result,
      200,
    ).send(c);
  } catch (error) {
    logger.error(
      { error },
      "Failed to delete master trek",
    );

    if (error instanceof CustomError) {
      return ApiResponse.error(
        error.message,
        error.statusCode,
      ).send(c);
    }

    return ApiResponse.error(
      "Failed to delete trek",
      500,
    ).send(c);
  }
};


export const getAllMasterTreksAdmin = async (
  c: Context,
): Promise<Response> => {
  try {
    const { search, cursor, limit, status } = c.req.valid("query" as never) as MasterTrekAdminListQuery;

    const result =
      await MasterTrekService.getAllMasterTreksAdminService(
        limit,
        cursor,
        search,
        status,
      );

    logger.info(
      { limit, cursor },
      "Master treks fetched successfully for admin",
    );

    return ApiResponse.success(
      "Treks fetched successfully",
      result,
      200,
    ).send(c);
  } catch (error) {
    logger.error(
      { error },
      "Failed to fetch master treks for admin",
    );

    if (error instanceof CustomError) {
      return ApiResponse.error(
        error.message,
        error.statusCode,
      ).send(c);
    }

    return ApiResponse.error(
      "Failed to fetch treks",
      500,
    ).send(c);
  }
};


export const getAllMasterTreksVendor = async (
  c: Context,
): Promise<Response> => {
  try {
    const { search, cursor, limit } = c.req.valid("query" as never) as TableQuery;

    const result =
      await MasterTrekService.getAllMasterTreksVendorService(
        limit,
        cursor,
        search,
      );

    logger.info(
      { limit, cursor },
      "Master treks fetched successfully for vendor",
    );

    return ApiResponse.success(
      "Treks fetched successfully",
      result,
      200,
    ).send(c);
  } catch (error) {
    logger.error(
      { error },
      "Failed to fetch master treks for vendor",
    );

    if (error instanceof CustomError) {
      return ApiResponse.error(
        error.message,
        error.statusCode,
      ).send(c);
    }

    return ApiResponse.error(
      "Failed to fetch treks",
      500,
    ).send(c);
  }
};


export const getMasterTrekByIdVendor = async (
  c: Context,
): Promise<Response> => {
  try {
    const trekId = c.req.param("id");

    if (!trekId) {
      logger.warn(
        "Vendor master trek fetch attempted without trek id",
      );

      return ApiResponse.error(
        "Trek ID is required",
        400,
      ).send(c);
    }

    const result =
      await MasterTrekService.getMasterTrekByIdVendorService(
        trekId,
      );

    logger.info(
      { trekId },
      "Master trek fetched successfully for vendor",
    );

    return ApiResponse.success(
      "Trek fetched successfully",
      result,
      200,
    ).send(c);
  } catch (error) {
    logger.error(
      { error },
      "Failed to fetch master trek for vendor",
    );

    if (error instanceof CustomError) {
      return ApiResponse.error(
        error.message,
        error.statusCode,
      ).send(c);
    }

    return ApiResponse.error(
      "Failed to fetch trek",
      500,
    ).send(c);
  }
};


export const getAllMasterTreksUser = async (
  c: Context,
): Promise<Response> => {
  try {
    const { search, cursor, limit } = c.req.valid("query" as never) as TableQuery;

    const result =
      await MasterTrekService.getAllMasterTreksUserService(
        limit,
        cursor,
        search,
      );

    logger.info(
      { limit, cursor },
      "Master treks fetched successfully for user",
    );

    return ApiResponse.success(
      "Treks fetched successfully",
      result,
      200,
    ).send(c);
  } catch (error) {
    logger.error(
      { error },
      "Failed to fetch master treks for user",
    );

    if (error instanceof CustomError) {
      return ApiResponse.error(
        error.message,
        error.statusCode,
      ).send(c);
    }

    return ApiResponse.error(
      "Failed to fetch treks",
      500,
    ).send(c);
  }
};


export const getMasterTrekBySlugUser = async (
  c: Context,
): Promise<Response> => {
  try {
    const slug = c.req.param("slug");

    if (!slug) {
      logger.warn(
        "User master trek fetch attempted without trek slug",
      );

      return ApiResponse.error(
        "Trek slug is required",
        400,
      ).send(c);
    }

    const result =
      await MasterTrekService.getMasterTrekBySlugUserService(
        slug,
      );

    logger.info(
      { slug },
      "Master trek fetched successfully for user",
    );

    return ApiResponse.success(
      "Trek fetched successfully",
      result,
      200,
    ).send(c);
  } catch (error) {
    logger.error(
      { error },
      "Failed to fetch master trek for user",
    );

    if (error instanceof CustomError) {
      return ApiResponse.error(
        error.message,
        error.statusCode,
      ).send(c);
    }

    return ApiResponse.error(
      "Failed to fetch trek",
      500,
    ).send(c);
  }
};


export const getMasterTrekByIdUser = async (
  c: Context,
): Promise<Response> => {
  try {
    const trekId = c.req.param("id");

    if (!trekId) {
      logger.warn(
        "User master trek fetch attempted without trek id",
      );

      return ApiResponse.error(
        "Trek ID is required",
        400,
      ).send(c);
    }

    const result =
      await MasterTrekService.getMasterTrekByIdUserService(
        trekId,
      );

    logger.info(
      { trekId },
      "Master trek fetched successfully for user",
    );

    return ApiResponse.success(
      "Trek fetched successfully",
      result,
      200,
    ).send(c);
  } catch (error) {
    logger.error(
      { error },
      "Failed to fetch master trek for user",
    );

    if (error instanceof CustomError) {
      return ApiResponse.error(
        error.message,
        error.statusCode,
      ).send(c);
    }

    return ApiResponse.error(
      "Failed to fetch trek",
      500,
    ).send(c);
  }
};







// --- Public trek lists (featured-treks / popular-treks checklists) ----------

export const getFeaturedTreksController = async (
  c: Context,
): Promise<Response> => {
  try {
    const { limit } = c.req.valid("query" as never) as { limit: number };
    const result = await TrekCardService.getFeaturedTreksService(limit);

    return ApiResponse.success("Featured treks fetched successfully", result).send(c);
  } catch (error) {
    logger.error({ error }, "Featured treks fetch failed");

    return ApiResponse.error("Failed to fetch featured treks", 500).send(c);
  }
};

export const getPopularTreksController = async (
  c: Context,
): Promise<Response> => {
  try {
    const { limit } = c.req.valid("query" as never) as { limit: number };
    const result = await TrekCardService.getPopularTreksService(limit);

    return ApiResponse.success("Popular treks fetched successfully", result).send(c);
  } catch (error) {
    logger.error({ error }, "Popular treks fetch failed");

    return ApiResponse.error("Failed to fetch popular treks", 500).send(c);
  }
};

export const getTrekWeatherController = async (
  c: Context,
): Promise<Response> => {
  try {
    const slug = c.req.param("slug");

    if (!slug) {
      return ApiResponse.error("Trek slug is required", 400).send(c);
    }

    const result = await WeatherService.getTrekWeatherService(slug);

    return ApiResponse.success("Weather fetched successfully", result).send(c);
  } catch (error) {
    if (error instanceof CustomError) {
      logger.warn({ error }, "Trek weather fetch rejected");
      return ApiResponse.error(error.message, error.statusCode).send(c);
    }

    logger.error({ error }, "Trek weather fetch failed");
    return ApiResponse.error("Failed to fetch weather", 500).send(c);
  }
};

export const recomputeClimateProfileController = async (
  c: Context,
): Promise<Response> => {
  try {
    const trekId = c.req.param("id");

    if (!trekId) {
      return ApiResponse.error("Trek ID is required", 400).send(c);
    }

    const result = await WeatherService.recomputeClimateProfileService(trekId);
    logger.info({ trekId }, "Climate profile recomputed successfully");

    return ApiResponse.success("Climate profile recomputed successfully", result).send(c);
  } catch (error) {
    if (error instanceof CustomError) {
      logger.warn({ error }, "Climate profile recomputation rejected");
      return ApiResponse.error(error.message, error.statusCode).send(c);
    }

    logger.error({ error }, "Climate profile recomputation failed");
    return ApiResponse.error("Failed to recompute climate profile", 500).send(c);
  }
};
