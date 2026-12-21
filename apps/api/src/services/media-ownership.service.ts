import type { MediaPurpose } from "@mono/database";
import { findMediaByIds, findMediaByUrls } from "../repositories/upload.repository.js";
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
  const foreign = toCheck.filter((url) => !url.startsWith(`${config.R2_PUBLIC_URL}/`) && !(purpose === "CERTIFICATE" && url.startsWith("private://")));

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

/**
 * Admin access checklist §8 (recommended fix): image fields may be sent as
 * media ids from /api/upload. Each id must be a confirmed (UPLOADED) upload of
 * the caller for the field's purpose; the returned URLs, in the order of
 * `ids`, come from our own Media rows, never from the client. Media whose URL
 * is in `alreadyStored` (already on the record, or staff photos it may reuse,
 * such as the master trek's gallery) is accepted whoever uploaded it.
 */
export const resolveOwnMediaUrls = async (
  userId: string,
  ids: string[],
  purpose: MediaPurpose,
  alreadyStored: Iterable<string | null | undefined> = [],
): Promise<string[]> => {
  if (ids.length === 0) {
    return [];
  }

  const reusable = new Set([...alreadyStored].filter(Boolean));
  const media = new Map((await findMediaByIds([...new Set(ids)])).map((row) => [row.id, row]));
  const invalid = ids.filter((id) => {
    const row = media.get(id);
    if (row && reusable.has(row.url)) return false;
    return !row || row.ownerId !== userId || row.purpose !== purpose || row.status !== "UPLOADED";
  });

  if (invalid.length > 0) {
    throw new CustomError(
      `Upload not found, not confirmed, or not uploaded as ${purpose}: ${invalid.join(", ")}`,
      400,
    );
  }

  return ids.map((id) => media.get(id)!.url);
};

/**
 * One image field sent either as URLs (transition) or as media ids. Returns
 * the URLs to store, checked either way; undefined when neither was sent.
 */
export const resolveImageField = async (
  userId: string,
  field: { urls?: Array<string | null | undefined>; mediaIds?: string[] },
  purpose: MediaPurpose,
  alreadyStored: Iterable<string | null | undefined> = [],
): Promise<string[] | undefined> => {
  if (field.mediaIds !== undefined) {
    return resolveOwnMediaUrls(userId, field.mediaIds, purpose, alreadyStored);
  }

  if (field.urls !== undefined) {
    await assertOwnUploads(userId, field.urls, purpose, alreadyStored);
    return field.urls.filter((url): url is string => Boolean(url));
  }

  return undefined;
};
