// The endpoints of 2026-12-19, with the real login and role checks: who may
// call each one, what it passes on, and what it refuses before any service runs.
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../config/index.js", () => ({
  default: { ALG: "HS256", JWT_ACCESS_SECRET: "a".repeat(40), JWT_REFRESH_SECRET: "b".repeat(40), ACCESS_TOKEN_EXPIRY: "15m", REFRESH_TOKEN_EXPIRY: "7d", GOOGLE_CLIENT_ID: "x", NODE_ENV: "development" },
}));
vi.mock("../utils/prisma.js", () => ({ prisma: {} }));
vi.mock("../repositories/package.repository.js");
vi.mock("../lib/email.service.js", () => ({}));
vi.mock("../services/departure-cancellation.service.js", () => ({
  requestDepartureCancellationService: vi.fn(),
  getCancellationRequestsService: vi.fn(),
  approveCancellationRequestService: vi.fn(),
  rejectCancellationRequestService: vi.fn(),
}));
vi.mock("../services/trek-role.service.js", () => ({
  requestTrekRoleService: vi.fn(),
  getOwnTrekRoleRequestsService: vi.fn(),
  getTrekRoleRequestsService: vi.fn(),
  approveTrekRoleRequestService: vi.fn(),
  rejectTrekRoleRequestService: vi.fn(),
}));
vi.mock("../services/team.service.js");
vi.mock("../services/package-bulk.service.js", async () => {
  const { CustomError } = await import("../utils/custom-error.js");
  return { CalendarError: class extends CustomError {}, closePackageService: vi.fn(), deleteDraftService: vi.fn(), replaceItineraryService: vi.fn(), saveSchedulesService: vi.fn() };
});

const { OpenAPIHono } = await import("@hono/zod-openapi");
const { signAccessToken } = await import("../lib/jwt.service.js");
const { CustomError } = await import("../utils/custom-error.js");
const Cancellation = await import("../services/departure-cancellation.service.js");
const TrekRole = await import("../services/trek-role.service.js");
const Team = await import("../services/team.service.js");
const Bulk = await import("../services/package-bulk.service.js");
const Packages = await import("../repositories/package.repository.js");

const app = new OpenAPIHono();
app.route("/api/admin", (await import("./staff-review.route.js")).staffReviewRoutes);
app.route("/api/package", (await import("./package.route.js")).PackageRoutes);
app.route("/api/vendor", (await import("./vendor.route.js")).VendorRoutes);
app.route("/api/team", (await import("./team.route.js")).teamRoutes);

type Role = "ADMIN" | "VENDOR" | "USER";
const call = async (method: string, path: string, role: Role | null, body?: unknown) =>
  app.request(path, {
    method,
    headers: {
      ...(role && { Authorization: `Bearer ${await signAccessToken({ id: `${role}-1`, sessionId: "s1", role })}` }),
      ...(body !== undefined && { "Content-Type": "application/json" }),
    },
    ...(body !== undefined && { body: JSON.stringify(body) }),
  });

beforeEach(() => {
  vi.resetAllMocks();
});

const DOC = { documentType: "PROFESSIONAL_CERTIFICATION", title: "BMC", issuingOrganization: "NIM", certificateMediaId: "m1", issueYear: 2020 };
const ROUTES: Array<[string, string, Role[], unknown?]> = [
  ["GET", "/api/admin/departure-cancellations", ["ADMIN"]],
  ["PATCH", "/api/admin/departure-cancellations/r1/approve", ["ADMIN"], {}],
  ["PATCH", "/api/admin/departure-cancellations/r1/reject", ["ADMIN"], { note: "The road is open" }],
  ["GET", "/api/admin/trek-role-requests", ["ADMIN"]],
  ["PATCH", "/api/admin/trek-role-requests/r1/approve", ["ADMIN"]],
  ["PATCH", "/api/admin/trek-role-requests/r1/reject", ["ADMIN"], { rejectionReason: "Blurry scan" }],
  ["PATCH", "/api/admin/packages/p1/eco-rating", ["ADMIN"], { ecoRating: 4 }],
  ["POST", "/api/package/p1/schedules/s1/cancellation-request", ["VENDOR", "ADMIN"], { reason: "Landslide on the route" }],
  ["PATCH", "/api/package/p1/close", ["VENDOR", "ADMIN"]],
  ["GET", "/api/vendor/trek-role-requests", ["VENDOR"]],
  ["POST", "/api/vendor/trek-role-requests", ["VENDOR"], { requestedRole: "TREK_LEADER", documents: [DOC] }],
  ["GET", "/api/team/active-account", ["VENDOR"]],
  ["PUT", "/api/team/active-account", ["VENDOR"], { teamId: null }],
];

describe.each(ROUTES)("%s %s", (method, path, allowed, body) => {
  it("asks for a login", async () => {
    expect((await call(method, path, null, body)).status).toBe(401);
  });

  it.each(["ADMIN", "VENDOR", "USER"] as const)("checks the role %s", async (role) => {
    vi.mocked(Cancellation.getCancellationRequestsService).mockResolvedValue([]);
    vi.mocked(TrekRole.getTrekRoleRequestsService).mockResolvedValue([]);
    vi.mocked(Packages.findPackageById).mockResolvedValue({ id: "p1" } as never);
    const { status } = await call(method, path, role, body);
    expect(status).toBe(allowed.includes(role) ? (method === "POST" ? 201 : 200) : 403);
  });
});

describe("departure cancellations", () => {
  it("passes on who asks, for which departure, and why", async () => {
    await call("POST", "/api/package/p1/schedules/s1/cancellation-request", "VENDOR", { reason: "Landslide on the route" });
    expect(Cancellation.requestDepartureCancellationService).toHaveBeenCalledWith("VENDOR-1", "p1", "s1", { reason: "Landslide on the route" });
  });

  it("lists open requests by default, in pages", async () => {
    vi.mocked(Cancellation.getCancellationRequestsService).mockResolvedValue([{ id: "a" }, { id: "b" }, { id: "c" }] as never);
    const response = await call("GET", "/api/admin/departure-cancellations?limit=2", "ADMIN");
    expect(Cancellation.getCancellationRequestsService).toHaveBeenCalledWith({ status: "PENDING", limit: 2 });
    expect((await response.json()).data).toEqual({ items: [{ id: "a" }, { id: "b" }], hasNextPage: true, nextCursor: "b" });
  });

  it("records the staff member who decided", async () => {
    await call("PATCH", "/api/admin/departure-cancellations/r1/approve", "ADMIN", { note: "Road closed" });
    expect(Cancellation.approveCancellationRequestService).toHaveBeenCalledWith("ADMIN-1", "r1", { note: "Road closed" });
  });

  it("refuses a rejection without a reason, an unknown status and an empty reason", async () => {
    expect((await call("PATCH", "/api/admin/departure-cancellations/r1/reject", "ADMIN", {})).status).toBe(400);
    expect((await call("GET", "/api/admin/departure-cancellations?status=DONE", "ADMIN")).status).toBe(400);
    expect((await call("POST", "/api/package/p1/schedules/s1/cancellation-request", "VENDOR", { reason: " " })).status).toBe(400);
    expect(Cancellation.rejectCancellationRequestService).not.toHaveBeenCalled();
    expect(Cancellation.requestDepartureCancellationService).not.toHaveBeenCalled();
  });

  it("keeps a refusal's status and hides an unexpected error", async () => {
    vi.mocked(Cancellation.approveCancellationRequestService).mockRejectedValueOnce(new CustomError("This request was already decided", 409));
    const refused = await call("PATCH", "/api/admin/departure-cancellations/r1/approve", "ADMIN", {});
    expect([refused.status, (await refused.json()).message]).toEqual([409, "This request was already decided"]);

    vi.mocked(Cancellation.approveCancellationRequestService).mockRejectedValueOnce(new Error("mongodb://user:secret@host"));
    const failed = await call("PATCH", "/api/admin/departure-cancellations/r1/approve", "ADMIN", {});
    expect(failed.status).toBe(500);
    expect(await failed.text()).not.toContain("secret");
  });
});

describe("trek role requests", () => {
  it("takes only trek roles and complete documents", async () => {
    for (const body of [{ requestedRole: "CAMP_OPERATOR" }, { requestedRole: "TREK_LEADER", documents: [{ ...DOC, certificateMediaId: undefined }] }]) {
      expect((await call("POST", "/api/vendor/trek-role-requests", "VENDOR", body)).status).toBe(400);
    }
    expect(TrekRole.requestTrekRoleService).not.toHaveBeenCalled();
  });

  it("passes the vendor and the request on", async () => {
    await call("POST", "/api/vendor/trek-role-requests", "VENDOR", { requestedRole: "TREK_LEADER", documents: [DOC] });
    expect(TrekRole.requestTrekRoleService).toHaveBeenCalledWith("VENDOR-1", { requestedRole: "TREK_LEADER", documents: [DOC] });
    await call("PATCH", "/api/admin/trek-role-requests/r1/reject", "ADMIN", { rejectionReason: "Blurry scan" });
    expect(TrekRole.rejectTrekRoleRequestService).toHaveBeenCalledWith("ADMIN-1", "r1", { rejectionReason: "Blurry scan" });
  });
});

describe("eco rating", () => {
  it.each([0, 6, 3.5, "4"])("refuses %s", async (ecoRating) => {
    expect((await call("PATCH", "/api/admin/packages/p1/eco-rating", "ADMIN", { ecoRating })).status).toBe(400);
  });

  it("saves a rating, clears it with null, and answers 404 for an unknown package", async () => {
    vi.mocked(Packages.findPackageById).mockResolvedValueOnce({ id: "p1" } as never).mockResolvedValueOnce({ id: "p1" } as never).mockResolvedValueOnce(null);
    await call("PATCH", "/api/admin/packages/p1/eco-rating", "ADMIN", { ecoRating: 5 });
    await call("PATCH", "/api/admin/packages/p1/eco-rating", "ADMIN", { ecoRating: null });
    expect(vi.mocked(Packages.updatePackageEcoRating).mock.calls).toEqual([["p1", 5], ["p1", null]]);
    expect((await call("PATCH", "/api/admin/packages/p1/eco-rating", "ADMIN", { ecoRating: 5 })).status).toBe(404);
  });
});

describe("active account and closing", () => {
  it("is not read as a team id", async () => {
    await call("GET", "/api/team/active-account", "VENDOR");
    expect(Team.getActiveAccountService).toHaveBeenCalledWith("VENDOR-1");
    expect(Team.getTeamDetailsService).not.toHaveBeenCalled();
    await call("PUT", "/api/team/active-account", "VENDOR", { teamId: "t1" });
    expect(Team.setActiveAccountService).toHaveBeenCalledWith("VENDOR-1", "t1");
    expect((await call("PUT", "/api/team/active-account", "VENDOR", {})).status).toBe(400);
  });

  it("closes the caller's package and keeps a refusal's status", async () => {
    await call("PATCH", "/api/package/p1/close", "VENDOR");
    expect(vi.mocked(Bulk.closePackageService).mock.calls[0]!.slice(0, 2)).toEqual(["VENDOR-1", "p1"]);
    vi.mocked(Bulk.closePackageService).mockRejectedValueOnce(new CustomError("Package is already closed", 409));
    expect((await call("PATCH", "/api/package/p1/close", "VENDOR")).status).toBe(409);
  });
});
