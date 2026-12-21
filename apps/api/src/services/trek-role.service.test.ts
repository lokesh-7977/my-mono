// trek-access-checklist.md §3: an approved upgrade adds a trek role next to the onboarding role.
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../utils/prisma.js", () => ({ prisma: {} }));
vi.mock("../lib/email.service.js", () => ({ notifyStaff: vi.fn(), sendNotice: vi.fn() }));
vi.mock("../repositories/trek-role.repository.js");
vi.mock("./onboarding.service.js", () => ({ toCertificationData: vi.fn(async (_user: string, data: object) => ({ ...data, certificateUrl: "private://x" })) }));
vi.mock("./team-recovery.service.js", () => ({ syncTeamRecovery: vi.fn() }));

const Repo = await import("../repositories/trek-role.repository.js");
const { syncTeamRecovery } = await import("./team-recovery.service.js");
const { requestTrekRoleService, approveTrekRoleRequestService, rejectTrekRoleRequestService } = await import("./trek-role.service.js");

const doc = (title: string, documentType = "PROFESSIONAL_CERTIFICATION") => ({ title, documentType, issuingOrganization: "NIM", certificateMediaId: "m1", issueYear: 2020 });
const profile = (change: object = {}) => ({
  vendorType: "ACTIVITY_HOST", trekRole: null, verificationStatus: "APPROVED",
  documents: [{ documentType: "IDENTITY_PROOF", title: "PAN Card" }], ...change,
});
const ask = (requestedRole: string, documents: object[] = []) => requestTrekRoleService("u1", { requestedRole, documents } as never);

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(Repo.findTrekRoleProfile).mockResolvedValue(profile() as never);
  vi.mocked(Repo.createTrekRoleRequest).mockResolvedValue({ id: "r1", status: "PENDING" } as never);
  vi.mocked(Repo.findTrekRoleRequest).mockResolvedValue({ id: "r1", userId: "u1", requestedRole: "TREK_LEADER", status: "PENDING", user: { email: "g@example.com" } } as never);
});

describe("requesting a trek role", () => {
  it("counts documents approved earlier together with the new ones", async () => {
    await expect(ask("TREK_LEADER", [doc("BMC")])).resolves.toMatchObject({ id: "r1" });
    expect(Repo.createTrekRoleRequest).toHaveBeenCalledWith("u1", "TREK_LEADER", [expect.objectContaining({ title: "BMC" })]);
  });

  it("names the certificates that are missing", async () => {
    await expect(ask("MOUNTAINEER", [doc("BMC")])).rejects.toMatchObject({ statusCode: 400, message: expect.stringMatching(/AMC.*Search and Rescue.*Wilderness First Aid/) });
    expect(Repo.createTrekRoleRequest).not.toHaveBeenCalled();
  });

  it.each([
    ["an unapproved vendor", { verificationStatus: "PENDING" }, 403],
    ["a role that adds nothing", { trekRole: "MOUNTAINEER" }, 409],
  ])("refuses %s", async (_name, change, statusCode) => {
    vi.mocked(Repo.findTrekRoleProfile).mockResolvedValue(profile(change) as never);
    await expect(ask("TREK_LEADER", [doc("BMC")])).rejects.toMatchObject({ statusCode });
  });
});

describe("staff decision", () => {
  it("approval re-checks the departures of the vendor's teams", async () => {
    vi.mocked(Repo.approveTrekRoleRequest).mockResolvedValue({ teamIds: ["t1", "t2"] });
    await approveTrekRoleRequestService("admin", "r1");
    expect(Repo.approveTrekRoleRequest).toHaveBeenCalledWith("r1", "admin");
    expect(vi.mocked(syncTeamRecovery).mock.calls).toEqual([["t1"], ["t2"]]);
  });

  it("a request is decided once", async () => {
    vi.mocked(Repo.approveTrekRoleRequest).mockResolvedValue(null);
    await expect(approveTrekRoleRequestService("admin", "r1")).rejects.toMatchObject({ statusCode: 409 });
    vi.mocked(Repo.rejectTrekRoleRequest).mockResolvedValue(false);
    await expect(rejectTrekRoleRequestService("admin", "r1", { rejectionReason: "Blurry scan" })).rejects.toMatchObject({ statusCode: 409 });
  });
});
