/** apps/docs/checklists/done/package/package-tagging-checklist.md */
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../services/departure-cancellation.service.js", () => ({ requestDepartureCancellationService: vi.fn() }));
vi.mock("../utils/prisma.js", () => ({ prisma: {} }));
vi.mock("../config/index.js", () => ({
  default: {
    ALG: "HS256",
    JWT_ACCESS_SECRET: "a".repeat(40),
    JWT_REFRESH_SECRET: "b".repeat(40),
    ACCESS_TOKEN_EXPIRY: "15m",
    REFRESH_TOKEN_EXPIRY: "7d",
    GOOGLE_CLIENT_ID: "x",
    NODE_ENV: "development",
  },
}));
let role = "ADMIN";
vi.mock("../middlewares/auth.middleware.js", () => ({
  authMiddleware: async (c: any, next: any) => {
    c.set("userId", "u1");
    c.set("role", role);
    await next();
  },
  requireRole:
    (...roles: string[]) =>
    async (c: any, next: any) =>
      roles.includes(c.get("role")) ? next() : c.json({ success: false, message: "Forbidden" }, 403),
  optionalAuthMiddleware: async (_c: any, next: any) => next(),
}));
vi.mock("../services/tag.service.js", () => ({
  listTagsService: vi.fn(async () => [{ slug: "camping" }]),
  createTagService: vi.fn(async (input: any) => ({ id: "t1", ...input })),
  updateTagService: vi.fn(async () => ({ id: "t1" })),
  setVendorPackageTagsService: vi.fn(async () => ({ id: "p1", tagIds: [] })),
  setPlatformPackageTagsService: vi.fn(async () => ({ id: "p1", tagIds: [] })),
}));
vi.mock("../services/package-enquiry.service.js", () => ({ createPackageEnquiryService: vi.fn() }));
vi.mock("../repositories/package.repository.js");

const Tags = await import("../services/tag.service.js");
const { tagRoutes } = await import("./tag.route.js");
const { PackageRoutes } = await import("./package.route.js");

const json = (method: string, body: unknown) => ({
  method,
  body: JSON.stringify(body),
  headers: { "Content-Type": "application/json" },
});

beforeEach(() => {
  role = "ADMIN";
  vi.clearAllMocks();
});

describe("tag routes", () => {
  it("lists active tags publicly, with filters", async () => {
    const res = await tagRoutes.request("/?assignable=true");
    expect(res.status).toBe(200);
    expect(Tags.listTagsService).toHaveBeenCalledWith({ assignable: true, limit: 20 });
  });

  it("returns a continuation from the last visible tag", async () => {
    const rows = ["a", "b", "c"].map((id) => ({
      id, slug: id, label: id, kind: "VENDOR" as const, vendorAssignable: true, isActive: true, sortOrder: 0,
    }));
    vi.mocked(Tags.listTagsService).mockResolvedValueOnce(rows);
    const response = await tagRoutes.request("/?search=camp&limit=2&cursor=previous");
    expect(Tags.listTagsService).toHaveBeenCalledWith({ search: "camp", limit: 2, cursor: "previous" });
    expect(await response.json()).toMatchObject({ data: rows.slice(0, 2), nextCursor: "b", hasNextPage: true });
  });

  it("lets admins create tags and blocks vendors", async () => {
    expect((await tagRoutes.request("/", json("POST", { slug: "snow", label: "Snow", kind: "VENDOR" }))).status).toBe(201);
    role = "VENDOR";
    expect((await tagRoutes.request("/", json("POST", { slug: "snow", label: "Snow", kind: "VENDOR" }))).status).toBe(403);
  });

  it("lets admins set platform badges on a package", async () => {
    const res = await tagRoutes.request("/package/p1/platform", json("PUT", { tags: ["verified"] }));
    expect(res.status).toBe(200);
    expect(Tags.setPlatformPackageTagsService).toHaveBeenCalledWith("p1", ["verified"]);
  });
});

describe("PUT /api/package/{id}/tags", () => {
  it("lets the vendor set their own tags", async () => {
    role = "VENDOR";
    const res = await PackageRoutes.request("/p1/tags", json("PUT", { tags: ["camping", "snow"] }));
    expect(res.status).toBe(200);
    expect(Tags.setVendorPackageTagsService).toHaveBeenCalledWith("u1", "p1", ["camping", "snow"]);
  });

  it("rejects more than 10 tags", async () => {
    role = "VENDOR";
    const tags = Array.from({ length: 11 }, (_, i) => `t${i}`);
    expect((await PackageRoutes.request("/p1/tags", json("PUT", { tags }))).status).toBe(400);
  });
});
