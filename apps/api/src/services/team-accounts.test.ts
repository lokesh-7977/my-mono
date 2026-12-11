// team-accounts-checklist.md §1–§4.
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../utils/prisma.js", () => ({ prisma: {} }));
vi.mock("../repositories/team.repository.js");
vi.mock("../repositories/package.repository.js");
vi.mock("../repositories/auth.repository.js", () => ({ findById: vi.fn(async () => ({ role: "VENDOR" })) }));
vi.mock("../lib/email.service.js", () => ({ sendVendorOnboardingInvitationEmail: vi.fn() }));

const Team = await import("../repositories/team.repository.js");
const Pkg = await import("../repositories/package.repository.js");
const TeamService = await import("./team.service.js");
const PackageService = await import("./package.service.js");

const member = (role: string, status = "ACTIVE", id = "m1") => ({ id, role, status }) as never;
const types = (...vendorTypes: string[]) => vendorTypes.map((vendorType) => ({ user: { vendorProfile: { vendorType } } }));

beforeEach(() => vi.resetAllMocks());

describe("my teams", () => {
  it("returns the caller's role and each team's trek level from trek-role members only", async () => {
    vi.mocked(Team.findMyTeams).mockResolvedValue([
      { role: "OWNER", joinedAt: null, team: { id: "t1", name: "A", logoUrl: null, members: types("LOCAL_TRAIL_GUIDE", "MOUNTAINEER") } },
      { role: "MEMBER", joinedAt: null, team: { id: "t2", name: "B", logoUrl: null, members: types("EXPERIENCE_ORGANIZER") } },
    ] as never);
    await expect(TeamService.getMyTeamsService("u1")).resolves.toEqual([
      expect.objectContaining({ id: "t1", role: "OWNER", maxDifficulty: "PRO", highestVendorType: "MOUNTAINEER" }),
      expect.objectContaining({ id: "t2", role: "MEMBER", maxDifficulty: null, highestVendorType: null }),
    ]);
  });
});

describe("membership changes", () => {
  it("a member can leave", async () => {
    vi.mocked(Team.findTeamMember).mockResolvedValue(member("MEMBER"));
    await TeamService.leaveTeamService("u1", "t1");
    expect(Team.endTeamMembership).toHaveBeenCalledWith("m1", "LEFT");
  });

  it("the owner can't leave without handing over ownership", async () => {
    vi.mocked(Team.findTeamMember).mockResolvedValue(member("OWNER"));
    await expect(TeamService.leaveTeamService("u1", "t1")).rejects.toMatchObject({ statusCode: 409 });
    expect(Team.endTeamMembership).not.toHaveBeenCalled();
  });

  it("only the owner removes members", async () => {
    vi.mocked(Team.findTeamMember).mockResolvedValueOnce(member("MEMBER"));
    await expect(TeamService.removeTeamMemberService("u1", "t1", "u2")).rejects.toMatchObject({ statusCode: 403 });

    vi.mocked(Team.findTeamMember)
      .mockResolvedValueOnce(member("OWNER"))
      .mockResolvedValueOnce(member("MEMBER", "ACTIVE", "m2"));
    await TeamService.removeTeamMemberService("u1", "t1", "u2");
    expect(Team.endTeamMembership).toHaveBeenCalledWith("m2", "REMOVED");
  });

  it("ownership goes to an active member", async () => {
    vi.mocked(Team.findTeamMember)
      .mockResolvedValueOnce(member("OWNER"))
      .mockResolvedValueOnce(member("MEMBER", "LEFT", "m2"));
    await expect(TeamService.transferTeamOwnershipService("u1", "t1", "u2")).rejects.toMatchObject({ statusCode: 400 });

    vi.mocked(Team.findTeamMember)
      .mockResolvedValueOnce(member("OWNER"))
      .mockResolvedValueOnce(member("MEMBER", "ACTIVE", "m2"));
    await TeamService.transferTeamOwnershipService("u1", "t1", "u2");
    expect(Team.transferTeamOwnership).toHaveBeenCalledWith("m1", "m2");
  });
});

describe("package lists per account", () => {
  it("a team's list needs active membership", async () => {
    vi.mocked(Team.findTeamMember).mockResolvedValue(member("MEMBER", "REMOVED"));
    await expect(PackageService.getMyActivitiesService("u1", { teamId: "t1", limit: 20, page: 1 } as never))
      .rejects.toMatchObject({ statusCode: 403 });
    expect(Pkg.findVendorPackages).not.toHaveBeenCalled();
  });
});

describe("publishing a team package re-checks the team's level", () => {
  const teamDraft = {
    id: "p1", createdByUserId: "u1", teamId: "t1", masterTrekId: "k1", status: "DRAFT", title: "x",
    locationId: "STATE:HP", durationDays: 3, difficulty: "PRO", publishedAt: null, itineraryDays: [{}], schedules: [],
    galleryImages: ["1", "2", "3", "4", "5"], inclusions: ["Meals"], exclusions: [], packingList: ["Boots"],
    fitnessAndExperienceRequirement: "Fit",
  };

  it("refuses when the team no longer reaches the trek", async () => {
    vi.mocked(Pkg.findPackageForPublish).mockResolvedValue(teamDraft as never);
    vi.mocked(Team.findTeamMember).mockResolvedValue(member("MEMBER"));
    vi.mocked(Pkg.findMasterTrekById).mockResolvedValue({ id: "k1", difficulty: "PRO" } as never);
    vi.mocked(Team.findTeamLevelMemberTypes).mockResolvedValue(["LOCAL_TRAIL_GUIDE"]);
    await expect(PackageService.publishPackageService("u1", "p1")).rejects.toMatchObject({
      statusCode: 403, message: "This team can publish packages up to EASY difficulty",
    });
  });
});
