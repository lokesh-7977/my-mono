// Admin access checklist §8: image fields accept only our confirmed uploads.
import { describe, expect, it, vi } from "vitest";

vi.mock("../config/index.js", () => ({ default: { R2_PUBLIC_URL: "https://cdn.test" } }));
vi.mock("../repositories/upload.repository.js", () => ({
  findMediaByUrls: vi.fn(async () => [
    { url: "https://cdn.test/mine.jpg", ownerId: "u1", purpose: "AVATAR", status: "UPLOADED" },
    { url: "https://cdn.test/pending.jpg", ownerId: "u1", purpose: "AVATAR", status: "PENDING" },
    { url: "https://cdn.test/theirs.jpg", ownerId: "u2", purpose: "AVATAR", status: "UPLOADED" },
  ]),
}));

const { assertOwnUploads } = await import("./media-ownership.service.js");

describe("assertOwnUploads", () => {
  it("accepts a confirmed upload of the caller for the right purpose", async () => {
    await expect(assertOwnUploads("u1", ["https://cdn.test/mine.jpg"], "AVATAR")).resolves.toBeUndefined();
  });

  it("rejects third-party URLs", async () => {
    await expect(assertOwnUploads("u1", ["https://images.google.com/x.jpg"], "AVATAR"))
      .rejects.toMatchObject({ statusCode: 400 });
  });

  it.each([
    ["unconfirmed", "https://cdn.test/pending.jpg", "AVATAR"],
    ["another user's", "https://cdn.test/theirs.jpg", "AVATAR"],
    ["wrong purpose", "https://cdn.test/mine.jpg", "CERTIFICATE"],
    ["unknown", "https://cdn.test/missing.jpg", "AVATAR"],
  ] as const)("rejects an %s upload", async (_label, url, purpose) => {
    await expect(assertOwnUploads("u1", [url], purpose)).rejects.toMatchObject({ statusCode: 400 });
  });

  it("accepts values already stored on the entity unchanged", async () => {
    await expect(
      assertOwnUploads("u1", ["https://legacy.example/old.jpg"], "AVATAR", ["https://legacy.example/old.jpg"]),
    ).resolves.toBeUndefined();
  });
});
