import { tableWindow, textMatch, type TableQuery } from "../utils/table-page.js";
import { uuidv7 } from "uuidv7";
import type { Tag, TagKind } from "@mono/database";
import { prisma } from "../utils/prisma.js";

const tagSelect = {
  id: true,
  slug: true,
  label: true,
  kind: true,
  vendorAssignable: true,
  isActive: true,
  sortOrder: true,
} as const;

export const findActiveTags = async (filter: TableQuery & { kind?: TagKind; assignable?: boolean }): Promise<Pick<Tag, keyof typeof tagSelect>[]> => {
  return prisma.tag.findMany({
    where: {
      isActive: true,
      ...(filter.search && { OR: [{ label: textMatch(filter.search) }, { slug: textMatch(filter.search) }] }),
      ...(filter.kind && { kind: filter.kind }),
      ...(filter.assignable !== undefined && { vendorAssignable: filter.assignable }),
    },
    ...tableWindow(filter),
    orderBy: [{ sortOrder: "asc" }, { label: "asc" }, { id: "asc" }],
    select: tagSelect,
  });
};

export const findTagBySlug = async (slug: string) =>
  prisma.tag.findUnique({ where: { slug }, select: tagSelect });

export const findTagById = async (id: string) =>
  prisma.tag.findUnique({ where: { id }, select: tagSelect });

export const findTagsBySlugs = async (
  slugs: string[],
): Promise<Pick<Tag, keyof typeof tagSelect>[]> =>
  prisma.tag.findMany({ where: { slug: { in: slugs } }, select: tagSelect });

export const findTagsByIds = async (ids: string[]) =>
  prisma.tag.findMany({ where: { id: { in: ids } }, select: tagSelect });

export const createTag = async (data: {
  slug: string;
  label: string;
  kind: TagKind;
  vendorAssignable: boolean;
  sortOrder: number;
}) => prisma.tag.create({ data: { id: uuidv7(), ...data }, select: tagSelect });

export const updateTag = async (
  id: string,
  data: { label?: string; vendorAssignable?: boolean; isActive?: boolean; sortOrder?: number },
) => prisma.tag.update({ where: { id }, data, select: tagSelect });

export const findPackageTagState = async (packageId: string) =>
  prisma.package.findUnique({
    where: { id: packageId },
    select: { id: true, createdByUserId: true, teamId: true, tagIds: true },
  });

/** Uses the relation so both sides (Package.tagIds, Tag.packageIds) stay in sync. */
export const setPackageTagIds = async (packageId: string, tagIds: string[]) =>
  prisma.package.update({
    where: { id: packageId },
    data: { tags: { set: tagIds.map((id) => ({ id })) } },
    select: { id: true, tagIds: true },
  });
