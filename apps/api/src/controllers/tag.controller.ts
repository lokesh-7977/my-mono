import { sendTablePage, type TableQuery } from "../utils/table-page.js";
import type { Context } from "hono";
import * as TagService from "../services/tag.service.js";
import ApiResponse from "../utils/api-response.js";
import { CustomError } from "../utils/custom-error.js";
import { logger } from "../utils/logger.js";

const handle = async (
  c: Context,
  action: () => Promise<unknown>,
  successMessage: string,
  failureMessage: string,
  status = 200,
): Promise<Response> => {
  try {
    const result = await action();
    return ApiResponse.success(successMessage, result, status).send(c);
  } catch (error) {
    if (error instanceof CustomError) {
      logger.warn({ error }, failureMessage);
      return ApiResponse.error(error.message, error.statusCode).send(c);
    }
    logger.error({ error }, failureMessage);
    return ApiResponse.error(failureMessage, 500).send(c);
  }
};

export const listTagsController = async (c: Context) => {
  const query = c.req.valid("query" as never) as TableQuery;
  try {
    const rows = await TagService.listTagsService(query);
    return sendTablePage(c, "Tags fetched successfully", rows, query.limit);
  } catch (error) {
    logger.error({ error }, "Failed to fetch tags");
    return ApiResponse.error("Failed to fetch tags", 500).send(c);
  }
};

export const createTagController = (c: Context) =>
  handle(
    c,
    () => TagService.createTagService(c.req.valid("json" as never)),
    "Tag created successfully",
    "Failed to create tag",
    201,
  );

export const updateTagController = (c: Context) =>
  handle(
    c,
    () => TagService.updateTagService(c.req.param("id") ?? "", c.req.valid("json" as never)),
    "Tag updated successfully",
    "Failed to update tag",
  );

export const setPlatformPackageTagsController = (c: Context) =>
  handle(
    c,
    () =>
      TagService.setPlatformPackageTagsService(
        c.req.param("packageId") ?? "",
        (c.req.valid("json" as never) as { tags: string[] }).tags,
      ),
    "Platform badges updated successfully",
    "Failed to update platform badges",
  );

export const setVendorPackageTagsController = (c: Context) =>
  handle(
    c,
    () =>
      TagService.setVendorPackageTagsService(
        c.get("userId"),
        c.req.param("id") ?? "",
        (c.req.valid("json" as never) as { tags: string[] }).tags,
      ),
    "Package tags updated successfully",
    "Failed to update package tags",
  );
