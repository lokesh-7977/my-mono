/** apps/docs/checklists/done/master-trek/featured-treks-checklist.md */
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
vi.mock("../services/trek-card.service.js", () => ({
  getFeaturedTreksService: vi.fn(async (limit: number) => Array.from({ length: limit }, (_, i) => ({ id: `t${i}` }))),
  getPopularTreksService: vi.fn(async () => []),
}));
vi.mock("../repositories/master-trek.repository.js");

const TrekCards = await import("../services/trek-card.service.js");
const { MasterTrekRoutes } = await import("./master-trek.route.js");
const { UpdateMasterTrekSchema } = await import("../validators/master-trek.validator.js");

describe("GET /api/master-trek/public/featured", () => {
  it("is public and not swallowed by /public/{id}", async () => {
    const res = await MasterTrekRoutes.request("/public/featured");
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toMatchObject({ success: true, message: "Featured treks fetched successfully" });
    expect(body.data).toHaveLength(8);
    expect(TrekCards.getFeaturedTreksService).toHaveBeenCalledWith(8);
  });

  it("accepts limit 1-24", async () => {
    expect((await MasterTrekRoutes.request("/public/featured?limit=3")).status).toBe(200);
    expect(TrekCards.getFeaturedTreksService).toHaveBeenLastCalledWith(3);
    expect((await MasterTrekRoutes.request("/public/featured?limit=25")).status).toBe(400);
  });
});

describe("admin featured fields", () => {
  it("can be set on trek update", () => {
    expect(UpdateMasterTrekSchema.safeParse({ isFeatured: true, featuredRank: 1 }).success).toBe(true);
    expect(UpdateMasterTrekSchema.safeParse({ featuredRank: 0 }).success).toBe(false);
    expect(UpdateMasterTrekSchema.safeParse({ featuredRank: null }).success).toBe(true);
  });
});

describe("GET /api/master-trek/public/popular", () => {
  it("is public and not swallowed by /public/{id}", async () => {
    const res = await MasterTrekRoutes.request("/public/popular?limit=4");
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toMatchObject({ success: true, message: "Popular treks fetched successfully", data: [] });
    expect(TrekCards.getPopularTreksService).toHaveBeenCalledWith(4);
  });
});
