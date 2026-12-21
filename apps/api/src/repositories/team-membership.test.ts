// team-accounts-checklist.md §6: a member who left can come back, and former members are not public.
import { beforeEach, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  teamMember: { create: vi.fn(), upsert: vi.fn(), findMany: vi.fn() },
  teamInvitation: { update: vi.fn() },
  team: { findFirst: vi.fn() },
}));
vi.mock("../utils/prisma.js", () => ({
  prisma: { ...db, $transaction: (run: (tx: typeof db) => unknown) => run(db) },
}));
const { acceptTeamInvitation, findTeamPublicProfileById, findTeamsMemberRoles } = await import("./team.repository.js");

beforeEach(() => vi.resetAllMocks());

it("accepting an invitation reactivates a former membership", async () => {
  await acceptTeamInvitation("i1", "t1", "u1");
  expect(db.teamMember.upsert).toHaveBeenCalledWith(expect.objectContaining({
    where: { teamId_userId: { teamId: "t1", userId: "u1" } },
    update: expect.objectContaining({ status: "ACTIVE", role: "MEMBER" }),
  }));
});

it("the public profile lists active members only", async () => {
  await findTeamPublicProfileById("t1");
  expect(db.team.findFirst.mock.calls[0]![0].select.members.where).toEqual({ status: "ACTIVE" });
});

it("groups both roles of every qualified member by team", async () => {
  db.teamMember.findMany.mockResolvedValue([
    { teamId: "t1", user: { vendorProfile: { vendorType: "ACTIVITY_HOST", trekRole: "MOUNTAINEER" } } },
    { teamId: "t1", user: { vendorProfile: { vendorType: "LOCAL_TRAIL_GUIDE", trekRole: null } } },
  ]);
  const roles = await findTeamsMemberRoles(["t1", "t2"]);
  expect(roles.get("t1")).toEqual(["ACTIVITY_HOST", "MOUNTAINEER", "LOCAL_TRAIL_GUIDE"]);
  expect(roles.get("t2")).toBeUndefined();
  expect(db.teamMember.findMany.mock.calls[0]![0].where).toMatchObject({
    teamId: { in: ["t1", "t2"] }, status: "ACTIVE",
    user: { status: "ACTIVE", vendorProfile: { is: { verificationStatus: "APPROVED" } } },
  });
});
