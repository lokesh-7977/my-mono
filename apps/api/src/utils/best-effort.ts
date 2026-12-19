import { logger } from "./logger.js";

/**
 * For side effects that must not undo or fail the action they follow, such as
 * an email about a cancellation that is already saved. Failures are logged.
 */
export const bestEffort = async (message: string, task: () => Promise<unknown>): Promise<boolean> => {
  try {
    await task();
    return true;
  } catch (error) {
    logger.error({ error }, message);
    return false;
  }
};
