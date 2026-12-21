/** apps/docs/checklists/done/package/package-enquiry-checklist.md */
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
vi.mock("../services/package-enquiry.service.js", () => ({
  createPackageEnquiryService: vi.fn(async () => ({ id: "e1", status: "NEW" })),
}));
vi.mock("../repositories/package.repository.js");

const Service = await import("../services/package-enquiry.service.js");
const { PackageRoutes } = await import("./package.route.js");

const body = { firstName: "Asha", email: "asha@example.com", phone: "+91 90000 00001" };
const post = (payload: unknown, headers: Record<string, string> = {}) =>
  PackageRoutes.request("/p1/enquiries", {
    method: "POST",
    body: JSON.stringify(payload),
    headers: { "Content-Type": "application/json", ...headers },
  });

beforeEach(() => vi.mocked(Service.createPackageEnquiryService).mockClear());

describe("POST /api/package/{packageId}/enquiries", () => {
  it("accepts a visitor without logging in", async () => {
    const res = await post(body);

    expect(res.status).toBe(201);
    expect(await res.json()).toMatchObject({
      success: true,
      message: "Enquiry sent successfully",
      data: { id: "e1", status: "NEW" },
    });
    expect(Service.createPackageEnquiryService).toHaveBeenCalledWith("p1", expect.objectContaining(body), null);
  });

  it("treats an invalid token as an anonymous visitor", async () => {
    const res = await post(body, { Authorization: "Bearer not-a-token" });
    expect(res.status).toBe(201);
    expect(Service.createPackageEnquiryService).toHaveBeenCalledWith("p1", expect.anything(), null);
  });

  it("rejects an invalid email with 400", async () => {
    expect((await post({ ...body, email: "nope" })).status).toBe(400);
    expect(Service.createPackageEnquiryService).not.toHaveBeenCalled();
  });
});
