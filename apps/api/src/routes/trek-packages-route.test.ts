/** apps/docs/checklists/done/master-trek/trek-packages-listing-checklist.md */
import { describe, expect, it, vi } from "vitest";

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
}));
vi.mock("../repositories/package.repository.js");
vi.mock("../services/package-enquiry.service.js", () => ({ createPackageEnquiryService: vi.fn() }));

const Service = await import("../services/trek-package.service.js");
const { PackageRoutes } = await import("./package.route.js");

describe("GET /api/package/master-trek/{masterTrekId}", () => {
  it("is public and passes parsed filters to the service", async () => {
    const res = await PackageRoutes.request("/master-trek/t1?sort=price_asc&minRating=4&limit=6");
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toMatchObject({ success: true, message: "Trek packages fetched successfully" });
    expect(Service.listTrekPackagesService).toHaveBeenCalledWith(
      "t1",
      expect.objectContaining({ sort: "price_asc", minRating: 4, limit: 6, page: 1 }),
    );
  });

  it("rejects an unknown sort with 400", async () => {
    expect((await PackageRoutes.request("/master-trek/t1?sort=cheapest")).status).toBe(400);
  });
});
