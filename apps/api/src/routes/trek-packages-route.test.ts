/** apps/docs/checklists/done/master-trek/trek-packages-listing-checklist.md */
import { describe, expect, it, vi } from "vitest";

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
vi.mock("../services/trek-package.service.js", () => ({
  listTrekPackagesService: vi.fn(async () => ({ packages: [], total: 0, page: 1, limit: 12, hasNextPage: false })),
  listPublicPackages: vi.fn(async () => ({ packages: [], total: 0, page: 1, limit: 2, nextCursor: null, hasNextPage: false })),
  listWishlistPackages: vi.fn(),
}));
vi.mock("../repositories/wishlist.repository.js", () => ({
  findWishlistIds: vi.fn(),
  saveWishlistItem: vi.fn(),
  removeWishlistItem: vi.fn(),
}));
vi.mock("../lib/jwt.service.js", () => ({
  verifyAccessToken: vi.fn(async () => ({ id: "u1", role: "VENDOR" })),
}));
vi.mock("../repositories/package.repository.js");
vi.mock("../services/package-enquiry.service.js", () => ({ createPackageEnquiryService: vi.fn() }));

const Service = await import("../services/trek-package.service.js");
const { PackageRoutes } = await import("./package.route.js");
const { wishlistRoutes } = await import("./wishlist.route.js");
const Wishlist = await import("../repositories/wishlist.repository.js");

describe("GET /api/package/master-trek/{masterTrekId}", () => {
  it("is public and passes parsed filters to the service", async () => {
    const res = await PackageRoutes.request("/master-trek/t1?sort=price_asc&minRating=4&limit=6");
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toMatchObject({ success: true, message: "Trek packages fetched successfully" });
    expect(Service.listTrekPackagesService).toHaveBeenCalledWith(
      "t1",
      expect.objectContaining({ sort: "price_asc", minRating: 4, limit: 6, page: 1 }),
      undefined,
    );
  });

  it("rejects an unknown sort with 400", async () => {
    expect((await PackageRoutes.request("/master-trek/t1?sort=cheapest")).status).toBe(400);
  });
});

it("parses repeatable difficulty and keeps personalized public responses private", async () => {
  const response = await PackageRoutes.request("/public?difficulty=EASY&difficulty=MODERATE&limit=2", {
    headers: { Authorization: "Bearer access-token" },
  });
  expect(response.status).toBe(200);
  expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  expect(await response.json()).toMatchObject({ data: [], total: 0, nextCursor: null, hasNextPage: false });
  expect(Service.listPublicPackages).toHaveBeenCalledWith(
    expect.objectContaining({ difficulty: ["EASY", "MODERATE"], limit: 2 }), "u1",
  );
});

it("requires login for wishlist operations and scopes writes to the authenticated user", async () => {
  expect((await wishlistRoutes.request("/")).status).toBe(401);
  const headers = { Authorization: "Bearer access-token" };
  for (const method of ["PUT", "DELETE"]) {
    expect((await wishlistRoutes.request("/p1", { method, headers })).status).toBe(200);
  }
  expect(Wishlist.saveWishlistItem).toHaveBeenCalledWith("u1", "p1");
  expect(Wishlist.removeWishlistItem).toHaveBeenCalledWith("u1", "p1");
});
