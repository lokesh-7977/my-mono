import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MediaResponse } from "../types/upload.js";

vi.mock("../config/index.js", () => ({
  default: { R2_PRESIGN_EXPIRY_SECONDS: 300 },
}));

vi.mock("../lib/r2.service.js", () => ({
  rootedKey: (key: string) => key,
  presignPut: vi.fn(async () => "https://signed.example/put"),
  headObject: vi.fn(),
  deleteObject: vi.fn(async () => undefined),
  publicUrl: (key: string) => `https://cdn.example/${key}`,
}));

const store = new Map<string, MediaResponse>();

vi.mock("../repositories/upload.repository.js", () => ({
  createMedia: vi.fn(async (data: Omit<MediaResponse, "status" | "createdAt" | "updatedAt">) => {
    const media: MediaResponse = {
      ...data,
      status: "PENDING",
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    store.set(media.id, media);
    return media;
  }),
  findMediaById: vi.fn(async (id: string) => store.get(id) ?? null),
  markMediaUploaded: vi.fn(async (id: string) => {
    const media = { ...store.get(id)!, status: "UPLOADED" as const };
    store.set(id, media);
    return media;
  }),
  deleteMediaById: vi.fn(async (id: string) => {
    store.delete(id);
  }),
}));

const R2 = await import("../lib/r2.service.js");
const {
  presignUploadService,
  confirmUploadService,
  getMediaService,
  deleteMediaService,
} = await import("./upload.service.js");

const presignAvatar = (userId = "owner") =>
  presignUploadService(userId, "USER", {
    fileName: "me.png",
    mimeType: "image/png",
    size: 1000,
    purpose: "AVATAR",
  });

const expectStatus = async (promise: Promise<unknown>, statusCode: number) => {
  await expect(promise).rejects.toMatchObject({ statusCode });
};

beforeEach(() => {
  store.clear();
  vi.mocked(R2.headObject).mockReset();
  vi.mocked(R2.deleteObject).mockClear();
});

describe("presignUploadService", () => {
  it("returns signed url and records PENDING media with key from mime type", async () => {
    const result = await presignAvatar();

    expect(result.uploadUrl).toBe("https://signed.example/put");
    expect(result.key).toBe(`avatar/owner/${result.mediaId}.png`);
    expect(result.url).toBe(`https://cdn.example/${result.key}`);
    expect(result.expiresIn).toBe(300);
    expect(result.headers["Content-Type"]).toBe("image/png");
    expect(store.get(result.mediaId)?.status).toBe("PENDING");
  });
});

describe("confirmUploadService", () => {
  it("rejects with 400 when object is not in R2 and stays PENDING", async () => {
    const { mediaId } = await presignAvatar();
    vi.mocked(R2.headObject).mockResolvedValue(null);

    await expectStatus(confirmUploadService("owner", "USER", mediaId), 400);
    expect(store.get(mediaId)?.status).toBe("PENDING");
  });

  it("rejects with 400 when uploaded size differs and stays PENDING", async () => {
    const { mediaId } = await presignAvatar();
    vi.mocked(R2.headObject).mockResolvedValue({ size: 999 });

    await expectStatus(confirmUploadService("owner", "USER", mediaId), 400);
    expect(store.get(mediaId)?.status).toBe("PENDING");
  });

  it("rejects with 400 when stored content type differs and stays PENDING", async () => {
    const { mediaId } = await presignAvatar();
    vi.mocked(R2.headObject).mockResolvedValue({
      size: 1000,
      contentType: "text/html",
    });

    await expectStatus(confirmUploadService("owner", "USER", mediaId), 400);
    expect(store.get(mediaId)?.status).toBe("PENDING");
  });

  it("marks UPLOADED when size matches and is idempotent", async () => {
    const { mediaId } = await presignAvatar();
    vi.mocked(R2.headObject).mockResolvedValue({
      size: 1000,
      contentType: "image/png",
    });

    const first = await confirmUploadService("owner", "USER", mediaId);
    const second = await confirmUploadService("owner", "USER", mediaId);

    expect(first.status).toBe("UPLOADED");
    expect(second.status).toBe("UPLOADED");
    expect(R2.headObject).toHaveBeenCalledTimes(1);
  });

  it("returns 404 to non-owner, even admin", async () => {
    const { mediaId } = await presignAvatar();

    await expectStatus(confirmUploadService("intruder", "USER", mediaId), 404);
    await expectStatus(confirmUploadService("admin", "ADMIN", mediaId), 404);
  });
});

describe("getMediaService / deleteMediaService", () => {
  it("returns 404 to non-owner user", async () => {
    const { mediaId } = await presignAvatar();

    await expectStatus(getMediaService("intruder", "USER", mediaId), 404);
    await expectStatus(deleteMediaService("intruder", "USER", mediaId), 404);
    expect(R2.deleteObject).not.toHaveBeenCalled();
  });

  it("lets admin read and delete any media, removing R2 object", async () => {
    const { mediaId, key } = await presignAvatar();

    expect((await getMediaService("admin", "ADMIN", mediaId)).id).toBe(mediaId);

    await deleteMediaService("admin", "ADMIN", mediaId);

    expect(R2.deleteObject).toHaveBeenCalledWith(key, false);
    expect(store.has(mediaId)).toBe(false);
  });
});
