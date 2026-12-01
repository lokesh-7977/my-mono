import { beforeEach, describe, expect, it, vi } from "vitest";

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
vi.mock("../services/weather.service.js", () => ({
  getTrekWeatherService: vi.fn(async () => ({ climate: null, current: null })),
  recomputeClimateProfileService: vi.fn(async () => ({ id: "t1" })),
}));
vi.mock("../services/master-trek.service.js", () => ({}));
vi.mock("../services/trek-card.service.js", () => ({
  getFeaturedTreksService: vi.fn(async () => []),
  getPopularTreksService: vi.fn(async () => []),
}));
vi.mock("../repositories/master-trek.repository.js");

const Weather = await import("../services/weather.service.js");
const { MasterTrekRoutes } = await import("./master-trek.route.js");
const { CustomError } = await import("../utils/custom-error.js");

beforeEach(() => {
  role = "ADMIN";
  vi.clearAllMocks();
});

describe("GET /api/master-trek/public/slug/{slug}/weather", () => {
  it("is public and returns both weather parts", async () => {
    const res = await MasterTrekRoutes.request("/public/slug/hampta/weather");
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toMatchObject({
      success: true,
      message: "Weather fetched successfully",
      data: { climate: null, current: null },
    });
    expect(Weather.getTrekWeatherService).toHaveBeenCalledWith("hampta");
  });

  it("passes a missing trek through as 404", async () => {
    vi.mocked(Weather.getTrekWeatherService).mockRejectedValueOnce(
      new CustomError("Trek not found", 404),
    );

    expect((await MasterTrekRoutes.request("/public/slug/nope/weather")).status).toBe(404);
  });
});

describe("POST /api/master-trek/{id}/climate-profile/recompute", () => {
  it("lets an admin recompute", async () => {
    const res = await MasterTrekRoutes.request("/t1/climate-profile/recompute", {
      method: "POST",
    });

    expect(res.status).toBe(200);
    expect(Weather.recomputeClimateProfileService).toHaveBeenCalledWith("t1");
  });

  it("blocks vendors", async () => {
    role = "VENDOR";

    expect(
      (await MasterTrekRoutes.request("/t1/climate-profile/recompute", {
        method: "POST",
      })).status,
    ).toBe(403);
    expect(Weather.recomputeClimateProfileService).not.toHaveBeenCalled();
  });
});
