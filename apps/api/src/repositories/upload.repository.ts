import type { CreateMediaRepoInput, MediaResponse } from "../types/upload.js";
import { prisma } from "../utils/prisma.js";

export const createMedia = (
  data: CreateMediaRepoInput,
): Promise<MediaResponse> => {
  return prisma.media.create({ data });
};

export const findMediaById = (
  id: string,
): Promise<MediaResponse | null> => {
  return prisma.media.findUnique({ where: { id } });
};

export const markMediaUploaded = (
  id: string,
): Promise<MediaResponse> => {
  return prisma.media.update({
    where: { id },
    data: { status: "UPLOADED" },
  });
};

export const deleteMediaById = async (id: string): Promise<void> => {
  await prisma.media.delete({ where: { id } });
};

export const findMediaByUrls = (
  urls: string[],
): Promise<MediaResponse[]> => {
  return prisma.media.findMany({ where: { url: { in: urls } } });
};

export const findMediaByIds = (
  ids: string[],
): Promise<MediaResponse[]> => {
  return prisma.media.findMany({ where: { id: { in: ids } } });
};

/** Roles of the given users, for checking who uploaded media. */
export const findUserRolesByIds = (ids: string[]) => {
  return prisma.user.findMany({
    where: { id: { in: ids } },
    select: { id: true, role: true },
  });
};
