// team-accounts-checklist.md §6: an under-qualified team is shown as not taking bookings.
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../utils/prisma.js", () => ({ prisma: {} }));
vi.mock("../repositories/team.repository.js", () => ({ findTeamsMemberRoles: vi.fn() }));

const Team = await import("../repositories/team.repository.js");
const { bookingEligibilityFor } = await import("./team-booking-eligibility.service.js");
const { vendorRoles, teamMaxDifficulty } = await import("../utils/vendor-capability.js");

beforeEach(() => vi.resetAllMocks());

const teams = (roles: Record<string, string[]>) =>
  vi.mocked(Team.findTeamsMemberRoles).mockResolvedValue(new Map(Object.entries(roles)) as never);

describe("bookingEligibilityFor", () => {
  it("pauses only the treks above the team's level", async () => {
    teams({ t1: ["LOCAL_TRAIL_GUIDE"] });
    const result = await bookingEligibilityFor([
      { id: "pro", teamId: "t1", difficulty: "PRO" },
      { id: "easy", teamId: "t1", difficulty: "EASY" },
    ]);
    expect(result.get("pro")).toEqual({ takingBookings: false, bookingBlockReason: "Needs an approved Mountaineer" });
    expect(result.get("easy")).toEqual({ takingBookings: true, bookingBlockReason: null });
  });

  it("reads each team once for a whole page of packages", async () => {
    teams({ t1: ["MOUNTAINEER"], t2: [] });
    await bookingEligibilityFor([
      { id: "a", teamId: "t1", difficulty: "PRO" },
      { id: "b", teamId: "t1", difficulty: "EASY" },
      { id: "c", teamId: "t2", difficulty: "EASY" },
    ]);
    expect(Team.findTeamsMemberRoles).toHaveBeenCalledExactlyOnceWith(["t1", "t2"]);
  });

  it("never pauses a personal package, and needs no query for it", async () => {
    const result = await bookingEligibilityFor([{ id: "a", teamId: null, difficulty: "PRO" }]);
    expect(result.get("a")?.takingBookings).toBe(true);
    expect(Team.findTeamsMemberRoles).not.toHaveBeenCalled();
  });

  it("pauses a team that has no members left", async () => {
    teams({});
    const result = await bookingEligibilityFor([{ id: "a", teamId: "t1", difficulty: "EASY" }]);
    expect(result.get("a")?.takingBookings).toBe(false);
  });
});

describe("a trek role added to an experience role", () => {
  it("counts for trek access", () => {
    expect(teamMaxDifficulty(vendorRoles({ vendorType: "ACTIVITY_HOST", trekRole: "TREK_LEADER" }))?.maxDifficulty).toBe("MODERATE");
    expect(teamMaxDifficulty(vendorRoles({ vendorType: "ACTIVITY_HOST", trekRole: null }))).toBeNull();
    expect(vendorRoles(null)).toEqual([]);
  });
});
