import type { Context } from "hono";
import ApiResponse from "./api-response.js";
import { CustomError } from "./custom-error.js";
import { logger } from "./logger.js";

/** Runs a controller action and maps CustomError to its status; anything else is a 500. */
export const runAction = async (
  c: Context,
  failure: string,
  run: () => Promise<{ message: string; data: unknown; status?: number }>,
): Promise<Response> => {
  try {
    const { message, data, status } = await run();
    return ApiResponse.success(message, data, status).send(c);
  } catch (error) {
    if (error instanceof CustomError) {
      logger.warn({ userId: c.get("userId"), error: error.message }, failure);
      return ApiResponse.error(error.message, error.statusCode).send(c);
    }

    logger.error({ userId: c.get("userId"), error }, failure);
    return ApiResponse.error(failure, 500).send(c);
  }
};
