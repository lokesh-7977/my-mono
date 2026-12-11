// admin-access-checklist.md §8: media ids for reviews and staff-only image fields.
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../repositories/upload.repository.js", () => ({
  findMediaByIds: vi.fn(),
  findMediaByUrls: vi.fn(async () => []),
  findUserRolesByIds: vi.fn(),
}));

const Upload = await import("../repositories/upload.repository.js");
const { resolveStaffMediaUrls, resolveTrekMedia } = await import("./staff-media.service.js");
const { CreateReviewSchema } = await import("../validators/review.validator.js");

const media = (id: string, purpose: string, ownerId = "admin", status = "UPLOADED") =>
  ({ id, purpose, ownerId, status, url: `https://cdn/${id}.jpg` });

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(Upload.findUserRolesByIds).mockResolvedValue([
    { id: "admin", role: "ADMIN" }, { id: "vendor", role: "VENDOR" },
  ] as never);
});

describe("staff media ids", () => {
  it("accepts any admin's confirmed uploads with a matching purpose", async () => {
    vi.mocked(Upload.findMediaByIds).mockResolvedValue([media("m1", "TREK_COVER")] as never);
    await expect(resolveStaffMediaUrls(["m1"], ["TREK_COVER"])).resolves.toEqual(["https://cdn/m1.jpg"]);
  });

  it("refuses a vendor's upload, an unconfirmed one, or the wrong purpose", async () => {
    vi.mocked(Upload.findMediaByIds).mockResolvedValue([
      media("v", "TREK_COVER", "vendor"), media("p", "TREK_COVER", "admin", "PENDING"), media("a", "AVATAR"),
    ] as never);
    await expect(resolveStaffMediaUrls(["v"], ["TREK_COVER"])).rejects.toMatchObject({ statusCode: 400 });
    await expect(resolveStaffMediaUrls(["p"], ["TREK_COVER"])).rejects.toMatchObject({ statusCode: 400 });
    await expect(resolveStaffMediaUrls(["a"], ["TREK_COVER"])).rejects.toMatchObject({ statusCode: 400 });
  });

  it("turns every trek media id into its URL field and drops the ids", async () => {
    vi.mocked(Upload.findMediaByIds).mockImplementation(async (ids: string[]) =>
      ids.map((id) => media(id, id.startsWith("i") ? "ICON" : id.startsWith("d") ? "ITINERARY_IMAGE" : "TREK_GALLERY")) as never);
    const result = await resolveTrekMedia({
      coverImageMediaId: "c1",
      galleryMediaIds: ["g1", "g2"],
      activities: [{ name: "Camping", iconMediaId: "i1" }],
      routes: [{ itineraryDays: [{ imageMediaIds: ["d1"], activities: [] }] }],
    } as never) as Record<string, any>;
    expect(result).toMatchObject({
      coverImageUrl: "https://cdn/c1.jpg",
      galleryImages: ["https://cdn/g1.jpg", "https://cdn/g2.jpg"],
      activities: [{ name: "Camping", iconUrl: "https://cdn/i1.jpg" }],
      routes: [{ itineraryDays: [{ imageUrls: ["https://cdn/d1.jpg"] }] }],
    });
    expect(result).not.toHaveProperty("coverImageMediaId");
    expect(result).not.toHaveProperty("galleryMediaIds");
    expect(result.activities[0]).not.toHaveProperty("iconMediaId");
    expect(result.routes[0].itineraryDays[0]).not.toHaveProperty("imageMediaIds");
  });
});

describe("review images", () => {
  it("takes media ids or URLs, not both", () => {
    const base = { bookingId: "b1", rating: 5, guideExpertise: 5, safetyProtocols: 5, logisticsAndCare: 5, sustainableImpact: 5, title: "Great", comment: "Loved it" };
    expect(CreateReviewSchema.safeParse({ ...base, imageMediaIds: ["m1"] }).success).toBe(true);
    expect(CreateReviewSchema.safeParse({ ...base, imageMediaIds: ["m1"], imageUrls: ["https://cdn/x.jpg"] }).success).toBe(false);
  });
});
