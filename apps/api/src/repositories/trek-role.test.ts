import { beforeEach, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  trekRoleRequest: { updateMany: vi.fn(), findUniqueOrThrow: vi.fn(), count: vi.fn(), create: vi.fn() },
  vendorProfile: { update: vi.fn(), updateMany: vi.fn() },
  userCertification: { updateMany: vi.fn(), createMany: vi.fn() },
  teamMember: { findMany: vi.fn() },
}));
vi.mock("../utils/prisma.js", () => ({ prisma: { ...db, $transaction: (run: (tx: typeof db) => unknown) => run(db) } }));
const { approveTrekRoleRequest, createTrekRoleRequest } = await import("./trek-role.repository.js");

beforeEach(() => {
  vi.resetAllMocks();
  db.trekRoleRequest.updateMany.mockResolvedValue({ count: 1 });
  db.trekRoleRequest.findUniqueOrThrow.mockResolvedValue({ userId: "u1", requestedRole: "TREK_LEADER" });
  db.teamMember.findMany.mockResolvedValue([{ teamId: "t1" }]);
});

it("approval adds the trek role, keeps the onboarding role and approves only this request's documents", async () => {
  await expect(approveTrekRoleRequest("r1", "admin")).resolves.toEqual({ teamIds: ["t1"] });
  expect(db.vendorProfile.update).toHaveBeenCalledWith({ where: { userId: "u1" }, data: { trekRole: "TREK_LEADER" } });
  expect(db.userCertification.updateMany.mock.calls[0]![0].where).toEqual({ trekRoleRequestId: "r1" });
});

it("approval of a decided request changes nothing", async () => {
  db.trekRoleRequest.updateMany.mockResolvedValue({ count: 0 });
  await expect(approveTrekRoleRequest("r1", "admin")).resolves.toBeNull();
  expect(db.vendorProfile.update).not.toHaveBeenCalled();
});

it("a vendor has one open request at a time", async () => {
  db.trekRoleRequest.count.mockResolvedValue(1);
  await expect(createTrekRoleRequest("u1", "TREK_LEADER", [])).rejects.toMatchObject({ statusCode: 409 });
});
