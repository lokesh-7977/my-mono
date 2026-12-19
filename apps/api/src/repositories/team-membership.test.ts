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
const { acceptTeamInvitation, findTeamPublicProfileById } = await import("./team.repository.js");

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
