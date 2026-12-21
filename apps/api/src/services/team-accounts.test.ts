// team-accounts-checklist.md §1–§4.
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../utils/prisma.js", () => ({ prisma: {} }));
vi.mock("../repositories/team.repository.js");
vi.mock("../repositories/package.repository.js");
vi.mock("../repositories/auth.repository.js", () => ({ findById: vi.fn(async () => ({ role: "VENDOR" })) }));
vi.mock("../lib/email.service.js", () => ({ sendVendorOnboardingInvitationEmail: vi.fn(), sendNotice: vi.fn(), notifyStaff: vi.fn() }));
vi.mock("./team-recovery.service.js", () => ({ syncTeamRecovery: vi.fn() }));

const Team = await import("../repositories/team.repository.js");
const Pkg = await import("../repositories/package.repository.js");
const Email = await import("../lib/email.service.js");
const { syncTeamRecovery } = await import("./team-recovery.service.js");
const TeamService = await import("./team.service.js");
const PackageService = await import("./package.service.js");

const member = (role: string, status = "ACTIVE", id = "m1") => ({ id, role, status }) as never;
const types = (...vendorTypes: string[]) => vendorTypes.map((vendorType) => ({ user: { vendorProfile: { vendorType } } }));

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(Team.membershipImpact).mockResolvedValue([]);
});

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

describe("active account", () => {
  it("remembers a team the caller belongs to, or the personal account", async () => {
    vi.mocked(Team.findTeamMember).mockResolvedValue(member("MEMBER"));
    await expect(TeamService.setActiveAccountService("u1", "t1")).resolves.toEqual({ teamId: "t1" });
    expect(Team.saveActiveTeamId).toHaveBeenLastCalledWith("u1", "t1");
    await expect(TeamService.setActiveAccountService("u1", null)).resolves.toEqual({ teamId: null });
  });

  it("refuses another team, and forgets one the vendor has left", async () => {
    vi.mocked(Team.findTeamMember).mockResolvedValue(member("MEMBER", "LEFT"));
    await expect(TeamService.setActiveAccountService("u1", "t1")).rejects.toMatchObject({ statusCode: 403 });
    vi.mocked(Team.findActiveTeamId).mockResolvedValue("t1");
    await expect(TeamService.getActiveAccountService("u1")).resolves.toEqual({ teamId: null });
    vi.mocked(Team.findTeamMember).mockResolvedValue(member("MEMBER"));
    await expect(TeamService.getActiveAccountService("u1")).resolves.toEqual({ teamId: "t1" });
  });
});

describe("membership changes", () => {
  it("a member can leave", async () => {
    vi.mocked(Team.findTeamMember).mockResolvedValue(member("MEMBER"));
    await TeamService.leaveTeamService("u1", "t1");
    expect(Team.endTeamMembership).toHaveBeenCalledWith("m1", "LEFT");
  });

  it("leaving reports the paused packages, tells owner and staff, and starts the recovery time", async () => {
    vi.mocked(Team.findTeamMember).mockResolvedValue(member("MEMBER"));
    vi.mocked(Team.membershipImpact).mockResolvedValue([{ id: "p1", title: "Summit" }]);
    vi.mocked(Team.endTeamMembership).mockResolvedValue({ id: "m1", status: "LEFT" } as never);
    vi.mocked(Team.findTeamOwnerContact).mockResolvedValue({ teamName: "Summit Co", email: "owner@example.com" });
    await expect(TeamService.leaveTeamService("u1", "t1")).resolves.toMatchObject({ status: "LEFT", affectedPackages: [{ id: "p1", title: "Summit" }] });
    expect(Team.membershipImpact).toHaveBeenCalledWith("t1", "u1");
    expect(Email.sendNotice).toHaveBeenCalledWith("owner@example.com", expect.any(String), expect.arrayContaining([expect.stringContaining("Summit")]));
    expect(Email.notifyStaff).toHaveBeenCalledOnce();
    expect(syncTeamRecovery).toHaveBeenCalledWith("t1");
  });

  it("sends nothing when no package is affected, and an email failure never undoes the change", async () => {
    vi.mocked(Team.findTeamMember).mockResolvedValue(member("MEMBER"));
    vi.mocked(Team.membershipImpact).mockResolvedValue([]);
    await TeamService.leaveTeamService("u1", "t1");
    expect(Email.notifyStaff).not.toHaveBeenCalled();

    vi.mocked(Team.membershipImpact).mockResolvedValue([{ id: "p1", title: "Summit" }]);
    vi.mocked(Team.findTeamOwnerContact).mockRejectedValue(new Error("down"));
    vi.mocked(syncTeamRecovery).mockRejectedValue(new Error("down"));
    await expect(TeamService.leaveTeamService("u1", "t1")).resolves.toBeDefined();
  });

  it("joining re-checks the team's departures", async () => {
    vi.mocked(Team.findTeamInvitationById).mockResolvedValue({ id: "i1", teamId: "t1", invitedUserId: "u1", status: "PENDING", expiresAt: null } as never);
    vi.mocked(Team.findApprovedVendorById).mockResolvedValue({ id: "u1" } as never);
    vi.mocked(Team.findTeamMember).mockResolvedValue(null);
    await TeamService.acceptTeamInvitationService("u1", "i1");
    expect(syncTeamRecovery).toHaveBeenCalledWith("t1");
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
