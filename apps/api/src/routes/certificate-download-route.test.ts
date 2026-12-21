// onboarding-profile-checklist.md §4: only the owner and staff can open a document, through a short-lived link.
import { beforeEach, expect, it, vi } from "vitest";

const caller = vi.hoisted(() => ({ userId: "owner", role: "VENDOR" }));
const findUnique = vi.hoisted(() => vi.fn());
vi.mock("../middlewares/auth.middleware.js", () => ({
  authMiddleware: async (c: any, next: any) => {
    c.set("userId", caller.userId);
    c.set("role", caller.role);
    await next();
  },
}));
vi.mock("../utils/prisma.js", () => ({ prisma: { userCertification: { findUnique } } }));
vi.mock("../services/upload.service.js", () => ({}));
vi.mock("../lib/r2.service.js", () => ({ presignPrivateGet: vi.fn(async (key: string) => `https://signed.example/${key}`) }));

const { presignPrivateGet } = await import("../lib/r2.service.js");
const { uploadRoutes } = await import("./upload.route.js");
const download = (userId: string, role: string) => {
  Object.assign(caller, { userId, role });
  return uploadRoutes.request("/certifications/d1/download");
};

beforeEach(() => {
  vi.clearAllMocks();
  findUnique.mockResolvedValue({ id: "d1", userId: "owner", certificateUrl: "private://certificates/d1" });
});

it.each([["the owner", "owner", "VENDOR"], ["staff", "admin", "ADMIN"]])("gives %s a link that nobody may cache", async (_name, userId, role) => {
  const response = await download(userId, role);
  expect(response.status).toBe(200);
  expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  expect((await response.json()).data).toEqual({ url: "https://signed.example/certificates/d1", expiresIn: 300 });
});

it("answers anyone else as if the document did not exist", async () => {
  const stranger = await download("someone", "VENDOR");
  findUnique.mockResolvedValue(null);
  const missing = await download("owner", "VENDOR");
  expect([stranger.status, missing.status]).toEqual([404, 404]);
  expect(await stranger.json()).toEqual(await missing.json());
  expect(presignPrivateGet).not.toHaveBeenCalled();
});

it("does not hand out the public address of a file that was not moved yet", async () => {
  findUnique.mockResolvedValue({ id: "d1", userId: "owner", certificateUrl: "https://cdn.example/aadhaar.pdf" });
  const response = await download("owner", "VENDOR");
  expect(response.status).toBe(409);
  expect(await response.text()).not.toContain("cdn.example");
});
