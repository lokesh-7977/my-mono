// team-accounts-checklist.md §6: an under-qualified team gets a fixed time, always ending before the departure.
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../utils/prisma.js", () => ({ prisma: {} }));
vi.mock("../lib/email.service.js", () => ({ notifyStaff: vi.fn(), sendNotice: vi.fn() }));
vi.mock("../repositories/team.repository.js", () => ({ findTeamsMemberRoles: vi.fn() }));
vi.mock("../repositories/team-recovery.repository.js");

const Repo = await import("../repositories/team-recovery.repository.js");
const Teams = await import("../repositories/team.repository.js");
const Email = await import("../lib/email.service.js");
const { recoveryDeadlineFor, syncTeamRecovery, findUnrecoveredDepartures } = await import("./team-recovery.service.js");

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const now = new Date("2027-01-01T00:00:00Z");
const at = (ms: number) => new Date(now.getTime() + ms);

describe("recoveryDeadlineFor", () => {
  it("gives the team the normal time when the departure is far away", () => {
    expect(recoveryDeadlineFor(at(60 * DAY), now)).toEqual(at(7 * DAY));
  });

  it("ends a day before an earlier departure", () => {
    expect(recoveryDeadlineFor(at(5 * DAY), now)).toEqual(at(4 * DAY));
  });

  it("still ends before the start when the departure is within a day", () => {
    expect(recoveryDeadlineFor(at(6 * HOUR), now)).toEqual(at(3 * HOUR));
  });

  it("follows the setting, and ignores a value that is not a positive number", () => {
    vi.stubEnv("TEAM_RECOVERY_DAYS", "3");
    expect(recoveryDeadlineFor(at(60 * DAY), now)).toEqual(at(3 * DAY));
    vi.stubEnv("TEAM_RECOVERY_DAYS", "soon");
    expect(recoveryDeadlineFor(at(60 * DAY), now)).toEqual(at(7 * DAY));
    vi.unstubAllEnvs();
  });
});

const row = (change: object = {}) => ({
  id: "s1", packageId: "p1", startDate: new Date(Date.now() + 60 * DAY), recoveryDeadline: null, confirmedBookings: 2,
  teamId: "t1", teamName: "Summit Co", ownerEmail: "owner@example.com", title: "Summit", difficulty: "PRO", ...change,
});
const level = (...roles: string[]) => vi.mocked(Teams.findTeamsMemberRoles).mockResolvedValue(new Map([["t1", roles]]) as never);

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(Repo.setRecoveryDeadline).mockResolvedValue(true);
  vi.mocked(Repo.clearRecoveryDeadline).mockResolvedValue(true);
});

describe("syncTeamRecovery", () => {
  it("starts the time for a booked departure and tells the owner and staff once", async () => {
    vi.mocked(Repo.findBookedTeamDepartures).mockResolvedValue([row(), row({ id: "s2" })] as never);
    level("TREK_LEADER");
    await syncTeamRecovery("t1");
    expect(Repo.setRecoveryDeadline).toHaveBeenCalledTimes(2);
    expect(Email.sendNotice).toHaveBeenCalledExactlyOnceWith("owner@example.com", expect.any(String), expect.any(Array));
    expect(Email.notifyStaff).toHaveBeenCalledOnce();
    expect(vi.mocked(Email.sendNotice).mock.calls[0]![2].join(" ")).toContain("approved Mountaineer");
  });

  it("does not restart or repeat a running time", async () => {
    vi.mocked(Repo.findBookedTeamDepartures).mockResolvedValue([row({ recoveryDeadline: new Date(Date.now() + DAY) })] as never);
    level("TREK_LEADER");
    await syncTeamRecovery("t1");
    expect(Repo.setRecoveryDeadline).not.toHaveBeenCalled();
    expect(Email.sendNotice).not.toHaveBeenCalled();
  });

  it("clears it when the team qualifies again, even after the time ran out", async () => {
    vi.mocked(Repo.findBookedTeamDepartures).mockResolvedValue([row({ recoveryDeadline: new Date(Date.now() - DAY) })] as never);
    level("MOUNTAINEER");
    await syncTeamRecovery("t1");
    expect(Repo.clearRecoveryDeadline).toHaveBeenCalledWith("s1");
  });

  it("leaves treks the team still qualifies for, and treks without a difficulty, alone", async () => {
    vi.mocked(Repo.findBookedTeamDepartures).mockResolvedValue([row({ difficulty: "EASY" }), row({ id: "s2", difficulty: null })] as never);
    level("LOCAL_TRAIL_GUIDE");
    await syncTeamRecovery("t1");
    expect(Repo.setRecoveryDeadline).not.toHaveBeenCalled();
  });
});

describe("findUnrecoveredDepartures", () => {
  it("returns only those past their deadline whose team still falls short", async () => {
    const past = new Date(Date.now() - 1000);
    vi.mocked(Repo.findBookedTeamDepartures).mockResolvedValue([
      row({ recoveryDeadline: past }), row({ id: "s2", recoveryDeadline: new Date(Date.now() + DAY) }), row({ id: "s3", difficulty: "EASY", recoveryDeadline: past }),
    ] as never);
    level("TREK_LEADER");
    expect((await findUnrecoveredDepartures()).map(({ id }) => id)).toEqual(["s1"]);
  });
});
