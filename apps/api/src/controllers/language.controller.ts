import type { Context } from "hono";
import * as LanguageService from "../services/language.service.js";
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
    return ApiResponse.success(successMessage, await action(), status).send(c);
  } catch (error) {
    if (error instanceof CustomError) {
      logger.warn({ error }, failureMessage);
      return ApiResponse.error(error.message, error.statusCode).send(c);
    }
    logger.error({ error }, failureMessage);
    return ApiResponse.error(failureMessage, 500).send(c);
  }
};

export const listLanguagesController = async (c: Context) => {
  const { includeInactive } = c.req.valid("query" as never) as { includeInactive?: boolean };
  const response = await handle(
    c,
    () => LanguageService.listLanguagesService(includeInactive ?? false, c.get("role")),
    "Languages fetched successfully",
    "Failed to fetch languages",
  );

  // The public list changes rarely; the staff list must always be fresh.
  if (response.ok) {
    response.headers.set("Cache-Control", includeInactive ? "private, no-store" : "public, max-age=300");
  }

  return response;
};

export const createLanguageController = (c: Context) =>
  handle(
    c,
    () => LanguageService.createLanguageService(c.req.valid("json" as never)),
    "Language created successfully",
    "Failed to create language",
    201,
  );

export const updateLanguageController = (c: Context) =>
  handle(
    c,
    () => LanguageService.updateLanguageService(c.req.param("id") ?? "", c.req.valid("json" as never)),
    "Language updated successfully",
    "Failed to update language",
  );
