import { describe, expect, it, vi } from "vitest";
import { Hono } from "hono";

vi.mock("../services/location.service.js", () => ({
  getLocationChildrenService: vi.fn(),
}));

const LocationService = await import("../services/location.service.js");
const { getLocationChildren } = await import("./location.controller.js");

describe("getLocationChildren (#6)", () => {
  it("returns 400 'Location id is required' when id is empty", async () => {
    const app = new Hono();
    // Route without an :id param, so c.req.param("id") is empty.
    app.get("/children", getLocationChildren);

    const res = await app.request("/children");

    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({
      success: false,
      statusCode: 400,
      message: "Location id is required",
    });
    expect(LocationService.getLocationChildrenService).not.toHaveBeenCalled();
  });
});
