import type { MediaPurpose } from "@mono/database";
import { findMediaByIds, findUserRolesByIds } from "../repositories/upload.repository.js";
import { CustomError } from "../utils/custom-error.js";

/**
 * Staff-only image fields (master trek, location) may be sent as media ids
 * (admin-access-checklist.md §8). Unlike vendor fields, the media may have
 * been uploaded by any admin: each id must be a confirmed (UPLOADED) upload
 * by an ADMIN with one of the field's purposes. URLs come from the Media rows,
 * in the order of `ids`.
 */
export const resolveStaffMediaUrls = async (
  ids: string[],
  purposes: MediaPurpose[],
): Promise<string[]> => {
  if (ids.length === 0) {
    return [];
  }

  const rows = await findMediaByIds([...new Set(ids)]);
  const media = new Map(rows.map((row) => [row.id, row]));
  const admins = new Set(
    (await findUserRolesByIds([...new Set(rows.map((row) => row.ownerId))]))
      .filter((user) => user.role === "ADMIN")
      .map((user) => user.id),
  );

  const invalid = ids.filter((id) => {
    const row = media.get(id);
    return !row || row.status !== "UPLOADED" || !purposes.includes(row.purpose) || !admins.has(row.ownerId);
  });

  if (invalid.length > 0) {
    throw new CustomError(
      `Upload not found, not confirmed, not uploaded by staff, or not a ${purposes.join("/")} upload: ${invalid.join(", ")}`,
      400,
    );
  }

  return ids.map((id) => media.get(id)!.url);
};

const one = async (id: string, purposes: MediaPurpose[]) => (await resolveStaffMediaUrls([id], purposes))[0]!;

export const COVER_PURPOSES: MediaPurpose[] = ["TREK_COVER", "TREK_GALLERY"];
export const GALLERY_PURPOSES: MediaPurpose[] = ["TREK_GALLERY", "TREK_COVER"];
export const ITINERARY_PURPOSES: MediaPurpose[] = ["TREK_GALLERY", "ITINERARY_IMAGE"];
export const ICON_PURPOSES: MediaPurpose[] = ["ICON"];

type Activity = { iconUrl?: string; iconMediaId?: string };
type Day = { imageUrls?: string[]; imageMediaIds?: string[]; activities?: Activity[] };
type Route = { itineraryDays?: Day[] };
type TrekMedia = {
  coverImageUrl?: string;
  coverImageMediaId?: string;
  galleryImages?: string[];
  galleryMediaIds?: string[];
  activities?: Activity[];
  routes?: Route[];
};

const resolveActivity = async <A extends Activity>({ iconMediaId, ...activity }: A) => ({
  ...activity,
  ...(iconMediaId !== undefined && { iconUrl: await one(iconMediaId, ICON_PURPOSES) }),
});

/**
 * Turns every media id field of a master trek create/update body into its
 * URL field (cover, gallery, activity icons, route day photos) and removes
 * the id fields, so the rest of the trek service sees URLs only.
 */
export const resolveTrekMedia = async <T extends TrekMedia>(data: T): Promise<T> => {
  const { coverImageMediaId, galleryMediaIds, ...rest } = data;

  return {
    ...rest,
    ...(coverImageMediaId !== undefined && { coverImageUrl: await one(coverImageMediaId, COVER_PURPOSES) }),
    ...(galleryMediaIds !== undefined && { galleryImages: await resolveStaffMediaUrls(galleryMediaIds, GALLERY_PURPOSES) }),
    ...(data.activities && { activities: await Promise.all(data.activities.map(resolveActivity)) }),
    ...(data.routes && {
      routes: await Promise.all(data.routes.map(async (route) => ({
        ...route,
        ...(route.itineraryDays && {
          itineraryDays: await Promise.all(route.itineraryDays.map(async ({ imageMediaIds, ...day }) => ({
            ...day,
            ...(imageMediaIds !== undefined && {
              imageUrls: await resolveStaffMediaUrls(imageMediaIds, ITINERARY_PURPOSES),
            }),
            ...(day.activities && { activities: await Promise.all(day.activities.map(resolveActivity)) }),
          }))),
        }),
      }))),
    }),
  } as T;
};
