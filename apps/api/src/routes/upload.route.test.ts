import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../middlewares/auth.middleware.js", () => ({
  authMiddleware: async (c: any, next: any) => {
    c.set("userId", "owner");
    c.set("role", "USER");
    await next();
  },
}));

vi.mock("../services/upload.service.js", () => ({
  presignUploadService: vi.fn(async () => ({ mediaId: "m1" })),
  confirmUploadService: vi.fn(),
  getMediaService: vi.fn(),
  deleteMediaService: vi.fn(),
}));

const { presignUploadService } = await import("../services/upload.service.js");
const { uploadRoutes } = await import("./upload.route.js");

const valid = {
  fileName: "me.png",
  mimeType: "image/png",
  size: 1000,
  purpose: "AVATAR",
};

const presign = (body: unknown, contentType?: string) =>
  uploadRoutes.request("/presign", {
    method: "POST",
    body: JSON.stringify(body),
    headers: contentType ? { "Content-Type": contentType } : {},
  });

beforeEach(() => {
  vi.mocked(presignUploadService).mockClear();
});

describe("POST /presign validation", () => {
  it.each([0, -1, 1.5])("rejects size %s with 400 in ApiResponse shape", async (size) => {
    const res = await presign({ ...valid, size }, "application/json");
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body).toMatchObject({ success: false, statusCode: 400 });
    expect(typeof body.message).toBe("string");
    expect(presignUploadService).not.toHaveBeenCalled();
  });

  it.each([undefined, "text/plain"])(
    "rejects body sent with content-type %s instead of skipping validation",
    async (contentType) => {
      const res = await presign({ ...valid, size: -5 }, contentType);

      expect(res.status).toBe(400);
      expect(presignUploadService).not.toHaveBeenCalled();
    },
  );

  it("passes normalized (trimmed, lower-cased) values to the service", async () => {
    const res = await presign(
      { ...valid, mimeType: " IMAGE/PNG ", fileName: "  me.png " },
      "application/json",
    );

    expect(res.status).toBe(201);
    expect(presignUploadService).toHaveBeenCalledWith("owner", "USER", {
      ...valid,
      mimeType: "image/png",
      fileName: "me.png",
    });
  });
});
