import { type TableQuery } from "../utils/table-page.js";
/**
 * Managed tag vocabulary (package-tagging-checklist.md §4.1).
 * Admins own the list. Vendors pick from active VENDOR tags marked
 * assignable; PLATFORM badges are set by admins only.
 */
import type { TagKind } from "@mono/database";
import * as Repo from "../repositories/tag.repository.js";
import { CustomError } from "../utils/custom-error.js";
import { assertCanEditPackage } from "./package-access.service.js";

type TagRow = {
  id: string;
  slug: string;
  label: string;
  kind: TagKind;
  vendorAssignable: boolean;
  isActive: boolean;
};

export const listTagsService = (filter: TableQuery & { kind?: TagKind; assignable?: boolean }) =>
  Repo.findActiveTags(filter);

export const createTagService = async (input: {
  slug: string;
  label: string;
  kind: TagKind;
  vendorAssignable?: boolean;
  sortOrder?: number;
}) => {
  if (await Repo.findTagBySlug(input.slug)) {
    throw new CustomError("A tag with this slug already exists", 409);
  }

  return Repo.createTag({
    slug: input.slug,
    label: input.label,
    kind: input.kind,
    // A vendor must never be able to give themselves a platform badge.
    vendorAssignable: input.kind === "PLATFORM" ? false : (input.vendorAssignable ?? true),
    sortOrder: input.sortOrder ?? 0,
  });
};

export const updateTagService = async (
  id: string,
  input: { label?: string; vendorAssignable?: boolean; isActive?: boolean; sortOrder?: number },
) => {
  const tag = await Repo.findTagById(id);

  if (!tag) {
    throw new CustomError("Tag not found", 404);
  }

  return Repo.updateTag(id, {
    ...input,
    ...(tag.kind === "PLATFORM" && { vendorAssignable: false }),
  });
};

const resolveSlugs = async (
  slugs: string[],
  accept: (tag: TagRow) => boolean,
  what: string,
): Promise<TagRow[]> => {
  const unique = [...new Set(slugs)];
  const found: TagRow[] = await Repo.findTagsBySlugs(unique);
  const bySlug = new Map(found.map((tag) => [tag.slug, tag]));
  const invalid = unique.filter((slug) => {
    const tag = bySlug.get(slug);
    return !tag || !tag.isActive || !accept(tag);
  });

  if (invalid.length) {
    throw new CustomError(`Not ${what}: ${invalid.join(", ")}`, 400);
  }

  return unique.map((slug) => bySlug.get(slug)!);
};

const keepOtherKind = async (currentIds: string[], keep: (tag: TagRow) => boolean) =>
  ((await Repo.findTagsByIds(currentIds)) as TagRow[]).filter(keep).map((tag) => tag.id);

/** Vendor replaces their own tags; platform badges on the package stay. */
export const setVendorPackageTagsService = async (
  userId: string,
  packageId: string,
  slugs: string[],
) => {
  const pkg = await Repo.findPackageTagState(packageId);

  if (!pkg) {
    throw new CustomError("Package not found", 404);
  }

  await assertCanEditPackage(userId, pkg, "You are not authorized to manage this package");

  const chosen = await resolveSlugs(
    slugs,
    (tag) => tag.kind === "VENDOR" && tag.vendorAssignable,
    "tags vendors can choose",
  );
  const platformIds = await keepOtherKind(pkg.tagIds, (tag) => tag.kind === "PLATFORM");

  return Repo.setPackageTagIds(packageId, [...platformIds, ...chosen.map((tag) => tag.id)]);
};

/** Admin replaces platform badges; vendor tags on the package stay. */
export const setPlatformPackageTagsService = async (packageId: string, slugs: string[]) => {
  const pkg = await Repo.findPackageTagState(packageId);

  if (!pkg) {
    throw new CustomError("Package not found", 404);
  }

  const chosen = await resolveSlugs(slugs, (tag) => tag.kind === "PLATFORM", "platform badges");
  const vendorIds = await keepOtherKind(pkg.tagIds, (tag) => tag.kind === "VENDOR");

  return Repo.setPackageTagIds(packageId, [...vendorIds, ...chosen.map((tag) => tag.id)]);
};
