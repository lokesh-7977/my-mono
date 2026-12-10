import type { MediaPurpose } from "@mono/database";
import { findMediaByUrls } from "../repositories/upload.repository.js";
import { CustomError } from "../utils/custom-error.js";

/**
 * Admin access checklist §8 ("if URLs stay for now"): an image field may only
 * hold a confirmed upload of ours, owned by the caller, uploaded for that
 * field's purpose. URLs in `alreadyStored` (the entity's current values) are
 * accepted unchanged, so re-sending a saved form keeps working for data that
 * predates this check.
 */
export const assertOwnUploads = async (
  userId: string,
  urls: Array<string | null | undefined>,
  purpose: MediaPurpose,
  alreadyStored: Iterable<string | null | undefined> = [],
): Promise<void> => {
  const stored = new Set(alreadyStored);
  const toCheck = [...new Set(urls.filter((url): url is string => Boolean(url) && !stored.has(url)))];

  if (toCheck.length === 0) {
    return;
  }

  // Loaded lazily so modules that import this one don't need env to load.
  const { default: config } = await import("../config/index.js");
  const foreign = toCheck.filter((url) => !url.startsWith(`${config.R2_PUBLIC_URL}/`));

  if (foreign.length > 0) {
    throw new CustomError("Images must be uploaded through /api/upload", 400);
  }

  const media = new Map((await findMediaByUrls(toCheck)).map((row) => [row.url, row]));
  const invalid = toCheck.filter((url) => {
    const row = media.get(url);
    return !row || row.ownerId !== userId || row.purpose !== purpose || row.status !== "UPLOADED";
  });

  if (invalid.length > 0) {
    throw new CustomError(
      `Upload not found, not confirmed, or not uploaded as ${purpose}: ${invalid.join(", ")}`,
      400,
    );
  }
};
