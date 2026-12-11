/** apps/docs/checklists/done/package/package-tagging-checklist.md §4.1 */
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../utils/prisma.js", () => ({ prisma: {} }));
vi.mock("../repositories/tag.repository.js");
vi.mock("../repositories/auth.repository.js", () => ({ findById: vi.fn(async () => ({ role: "VENDOR" })) }));
vi.mock("../repositories/team.repository.js", () => ({ findTeamMember: vi.fn(async () => null) }));

const Repo = await import("../repositories/tag.repository.js");
const {
  listTagsService,
  createTagService,
  updateTagService,
  setVendorPackageTagsService,
  setPlatformPackageTagsService,
} = await import("./tag.service.js");
const { CreateTagSchema } = await import("../validators/tag.validator.js");

const tags = [
  { id: "t-camp", slug: "camping", label: "Camping", kind: "VENDOR", vendorAssignable: true, isActive: true },
  { id: "t-snow", slug: "snow", label: "Snow", kind: "VENDOR", vendorAssignable: true, isActive: true },
  { id: "t-old", slug: "retired", label: "Retired", kind: "VENDOR", vendorAssignable: true, isActive: false },
  { id: "t-pick", slug: "editors-pick", label: "Editor's Pick", kind: "PLATFORM", vendorAssignable: false, isActive: true },
  { id: "t-ver", slug: "verified", label: "Verified", kind: "PLATFORM", vendorAssignable: false, isActive: true },
];

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(Repo.findTagsBySlugs).mockImplementation(async (slugs: string[]) => tags.filter((t) => slugs.includes(t.slug)) as never);
  vi.mocked(Repo.findTagsByIds).mockImplementation(async (ids: string[]) => tags.filter((t) => ids.includes(t.id)) as never);
  vi.mocked(Repo.setPackageTagIds).mockImplementation(async (_id: string, ids: string[]) => ({ id: "p1", tagIds: ids }) as never);
});

describe("tag management (admin)", () => {
  it("validates slug format", () => {
    expect(CreateTagSchema.safeParse({ slug: "family-friendly", label: "Family Friendly", kind: "VENDOR" }).success).toBe(true);
    expect(CreateTagSchema.safeParse({ slug: "Family Friendly", label: "x", kind: "VENDOR" }).success).toBe(false);
  });

  it("rejects a duplicate slug with 409", async () => {
    vi.mocked(Repo.findTagBySlug).mockResolvedValue(tags[0] as never);
    await expect(createTagService({ slug: "camping", label: "Camping", kind: "VENDOR" })).rejects.toMatchObject({ statusCode: 409 });
  });

  it("makes platform badges non-assignable by vendors", async () => {
    vi.mocked(Repo.findTagBySlug).mockResolvedValue(null as never);
    vi.mocked(Repo.createTag).mockImplementation(async (data: any) => data);
    await createTagService({ slug: "featured", label: "Featured", kind: "PLATFORM", vendorAssignable: true });
    expect(Repo.createTag).toHaveBeenCalledWith(expect.objectContaining({ kind: "PLATFORM", vendorAssignable: false }));
  });

  it("404s when updating a missing tag", async () => {
    vi.mocked(Repo.findTagById).mockResolvedValue(null as never);
    await expect(updateTagService("nope", { label: "x" })).rejects.toMatchObject({ statusCode: 404 });
  });

  it("lists active tags, optionally only vendor-assignable ones", async () => {
    vi.mocked(Repo.findActiveTags).mockResolvedValue([] as never);
    await listTagsService({ assignable: true, limit: 20 });
    expect(Repo.findActiveTags).toHaveBeenCalledWith({ assignable: true, limit: 20 });
  });
});

describe("setVendorPackageTagsService", () => {
  it("404s for a missing package and 403s for someone else's", async () => {
    vi.mocked(Repo.findPackageTagState).mockResolvedValue(null as never);
    await expect(setVendorPackageTagsService("v1", "p1", ["camping"])).rejects.toMatchObject({ statusCode: 404 });

    vi.mocked(Repo.findPackageTagState).mockResolvedValue({ id: "p1", createdByUserId: "other", teamId: null, tagIds: [] } as never);
    await expect(setVendorPackageTagsService("v1", "p1", ["camping"])).rejects.toMatchObject({ statusCode: 403 });
  });

  it("rejects unknown, inactive or platform tags with 400", async () => {
    vi.mocked(Repo.findPackageTagState).mockResolvedValue({ id: "p1", createdByUserId: "v1", tagIds: [] } as never);
    for (const bad of [["nope"], ["retired"], ["editors-pick"]]) {
      await expect(setVendorPackageTagsService("v1", "p1", bad)).rejects.toMatchObject({ statusCode: 400 });
    }
    expect(Repo.setPackageTagIds).not.toHaveBeenCalled();
  });

  it("replaces vendor tags and keeps platform badges", async () => {
    vi.mocked(Repo.findPackageTagState).mockResolvedValue({ id: "p1", createdByUserId: "v1", tagIds: ["t-camp", "t-pick"] } as never);
    await setVendorPackageTagsService("v1", "p1", ["snow"]);
    expect(Repo.setPackageTagIds).toHaveBeenCalledWith("p1", ["t-pick", "t-snow"]);
  });
});

describe("setPlatformPackageTagsService", () => {
  it("accepts only platform badges and keeps vendor tags", async () => {
    vi.mocked(Repo.findPackageTagState).mockResolvedValue({ id: "p1", createdByUserId: "v1", tagIds: ["t-camp", "t-pick"] } as never);

    await expect(setPlatformPackageTagsService("p1", ["camping"])).rejects.toMatchObject({ statusCode: 400 });

    await setPlatformPackageTagsService("p1", ["verified"]);
    expect(Repo.setPackageTagIds).toHaveBeenLastCalledWith("p1", ["t-camp", "t-ver"]);
  });
});
