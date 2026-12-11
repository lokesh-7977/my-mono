// team-accounts-checklist.md §1 and trek-access-checklist.md §1–§2.
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../repositories/auth.repository.js", () => ({ findById: vi.fn() }));
vi.mock("../repositories/team.repository.js", () => ({ findTeamMember: vi.fn() }));

const Auth = await import("../repositories/auth.repository.js");
const Team = await import("../repositories/team.repository.js");
const { canEditPackage } = await import("./package-access.service.js");
const { teamMaxDifficulty, trekMaxDifficulty } = await import("../utils/vendor-capability.js");

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(Auth.findById).mockResolvedValue({ role: "VENDOR" } as never);
  vi.mocked(Team.findTeamMember).mockResolvedValue(null);
});

describe("who may edit a package", () => {
  it("personal package: only its creator", async () => {
    await expect(canEditPackage("u1", { createdByUserId: "u1", teamId: null })).resolves.toBe(true);
    await expect(canEditPackage("u2", { createdByUserId: "u1", teamId: null })).resolves.toBe(false);
  });

  it("team package: every active member, not a former one", async () => {
    vi.mocked(Team.findTeamMember).mockResolvedValueOnce({ status: "ACTIVE" } as never);
    await expect(canEditPackage("u2", { createdByUserId: "u1", teamId: "t1" })).resolves.toBe(true);

    vi.mocked(Team.findTeamMember).mockResolvedValueOnce({ status: "LEFT" } as never);
    await expect(canEditPackage("u1", { createdByUserId: "u1", teamId: "t1" })).resolves.toBe(false);
  });

  it("staff: any package", async () => {
    vi.mocked(Auth.findById).mockResolvedValueOnce({ role: "ADMIN" } as never);
    await expect(canEditPackage("admin", { createdByUserId: "u1", teamId: null })).resolves.toBe(true);
  });
});

describe("trek levels follow the certificates each role's onboarding requires", () => {
  it("trek roles", () => {
    expect(trekMaxDifficulty("LOCAL_TRAIL_GUIDE")).toBe("EASY");
    expect(trekMaxDifficulty("TREK_LEADER")).toBe("MODERATE");
    expect(trekMaxDifficulty("MOUNTAINEER")).toBe("PRO");
  });

  it("experience roles get no trek access", () => {
    expect(trekMaxDifficulty("EXPERIENCE_ORGANIZER")).toBeNull();
    expect(trekMaxDifficulty("ACTIVITY_HOST")).toBeNull();
    expect(trekMaxDifficulty("CAMP_OPERATOR")).toBeNull();
  });

  it("a team counts only trek-role members", () => {
    expect(teamMaxDifficulty(["EXPERIENCE_ORGANIZER", "ACTIVITY_HOST"])).toBeNull();
    expect(teamMaxDifficulty(["EXPERIENCE_ORGANIZER", "LOCAL_TRAIL_GUIDE"]))
      .toEqual({ maxDifficulty: "EASY", vendorType: "LOCAL_TRAIL_GUIDE" });
    expect(teamMaxDifficulty(["LOCAL_TRAIL_GUIDE", "MOUNTAINEER", null]))
      .toEqual({ maxDifficulty: "PRO", vendorType: "MOUNTAINEER" });
  });
});
