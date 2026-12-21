// onboarding-profile-checklist.md §1-§6, language-options-checklist.md §4
// and location-lookup-checklist.md §3.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { UpdateOnboardingProfileSchema } from "../validators/onboarding.validator.js";

vi.mock("../repositories/onboarding.repository.js", () => ({
  findUserById: vi.fn(async () => ({ id: "u1", avatarUrl: "https://google/pic.jpg" })),
  findOnboardingProfile: vi.fn(),
  updateOnboardingProfile: vi.fn(async (_id: string, data: Record<string, unknown>) => ({
    id: "u1", email: "a@x.test", name: null, firstName: null, lastName: null, phone: null,
    address: null, permanentAddress: null, permanentSameAsCurrent: false, locationId: null,
    city: null, state: null, country: null, pinCode: null, languages: [], avatarUrl: null, bio: null,
    ...data,
  })),
  findVendorProfileByUserId: vi.fn(),
  updateVendorType: vi.fn(async (_id: string, vendorType: string) => ({ id: "vp1", vendorType })),
  findUserCertifications: vi.fn(async () => []),
  findUserCertificationById: vi.fn(),
  createUserCertification: vi.fn(async (_id: string, data: Record<string, unknown>) => ({ id: "d1", ...data })),
  updateUserCertification: vi.fn(async (_id: string, data: Record<string, unknown>) => ({ id: "d1", ...data })),
  deleteUserCertification: vi.fn(),
  findUserExperienceById: vi.fn(),
  deleteUserExperience: vi.fn(),
  updateVendorExpertise: vi.fn(async (_id: string, data: Record<string, unknown>) => ({
    id: "vp1", userId: "u1", ...data,
  })),
  submitVendorProfile: vi.fn(async () => ({ id: "vp1", verificationStatus: "PENDING" })),
}));
vi.mock("./language.service.js", () => ({
  resolveLanguageCodes: vi.fn(async (codes: string[], strict: boolean) => {
    if (strict && codes.includes("xx")) {
      const { CustomError } = await import("../utils/custom-error.js");
      throw new CustomError("Unknown or inactive language codes: xx", 400);
    }
    return codes.map((code) => ({ code, name: code.toUpperCase() }));
  }),
}));
vi.mock("./location.service.js", () => ({
  resolveLocationAncestors: vi.fn(async (id: string) =>
    id === "DIST:kullu"
      ? [
          { id: "COUNTRY:IN", name: "India", type: "COUNTRY", slug: "india" },
          { id: "STATE:HP", name: "Himachal Pradesh", type: "STATE", slug: "himachal-pradesh" },
          { id: "DIST:kullu", name: "Kullu", type: "DISTRICT", slug: "kullu" },
        ]
      : []),
}));
vi.mock("./media-ownership.service.js", () => ({
  resolveImageField: vi.fn(async (_userId: string, field: { urls?: string[]; mediaIds?: string[] }) =>
    field.mediaIds ? field.mediaIds.map((id) => `https://cdn/${id}.jpg`) : field.urls),
}));
vi.mock("../repositories/location.repository.js", () => ({
  findPickerParents: vi.fn(async (ids: string[]) =>
    [{ id: "STATE:HP", name: "Himachal Pradesh", type: "STATE" }, { id: "STATE:UK", name: "Uttarakhand", type: "STATE" }]
      .filter((row) => ids.includes(row.id))),
  findLocationsByNames: vi.fn(async (names: string[]) =>
    [{ id: "STATE:UK", name: "Uttarakhand", type: "STATE" }]
      .filter((row) => names.some((name) => name.toLowerCase() === row.name.toLowerCase()))),
}));

const Repo = await import("../repositories/onboarding.repository.js");
const Media = await import("./media-ownership.service.js");
const Service = await import("./onboarding.service.js");

const profile = (verificationStatus: string, vendorType = "TREK_LEADER") =>
  ({ id: "vp1", userId: "u1", vendorType, verificationStatus }) as never;

beforeEach(() => vi.clearAllMocks());

describe("profile", () => {
  const base = { firstName: "Asha", lastName: "Rawat" };

  it("requires a permanent address unless it is the same as current", () => {
    expect(UpdateOnboardingProfileSchema.safeParse({ ...base, permanentSameAsCurrent: false }).success).toBe(false);
    expect(UpdateOnboardingProfileSchema.safeParse({ ...base, permanentSameAsCurrent: true }).success).toBe(true);
  });

  it("clears the permanent address when it is the same as current", async () => {
    await Service.updateOnboardingProfileService("u1", {
      ...base, permanentSameAsCurrent: true, permanentAddress: "ignored",
    });
    expect(vi.mocked(Repo.updateOnboardingProfile).mock.calls[0]![1]).toMatchObject({
      permanentSameAsCurrent: true, permanentAddress: null, firstName: "Asha", lastName: "Rawat", name: "Asha Rawat",
    });
  });

  it("stores a location id and derives state, city and country from it", async () => {
    const result = await Service.updateOnboardingProfileService("u1", { ...base, locationId: "DIST:kullu" });
    expect(vi.mocked(Repo.updateOnboardingProfile).mock.calls[0]![1]).toMatchObject({
      locationId: "DIST:kullu", state: "Himachal Pradesh", city: "Kullu", country: "India",
    });
    expect(result.location).toMatchObject({ id: "DIST:kullu", type: "DISTRICT" });
    expect(result.location?.chain).toHaveLength(3);
  });

  it("rejects an unknown location", async () => {
    await expect(Service.updateOnboardingProfileService("u1", { ...base, locationId: "nope" }))
      .rejects.toMatchObject({ statusCode: 400 });
  });

  it("rejects an unknown language code and returns names for valid ones", async () => {
    await expect(Service.updateOnboardingProfileService("u1", { ...base, languages: ["hi", "xx"] }))
      .rejects.toMatchObject({ statusCode: 400 });
    const result = await Service.updateOnboardingProfileService("u1", { ...base, languages: ["hi"] });
    expect(result.languages).toEqual([{ code: "hi", name: "HI" }]);
  });

  it("checks a new avatar against the caller's uploads, allowing the current one", async () => {
    await Service.updateOnboardingProfileService("u1", { ...base, avatarUrl: "https://cdn/a.jpg" });
    expect(Media.resolveImageField).toHaveBeenCalledWith(
      "u1", { urls: ["https://cdn/a.jpg"], mediaIds: undefined }, "AVATAR", ["https://google/pic.jpg"],
    );
  });

  it("stores the URL of an avatar sent as a media id", async () => {
    await Service.updateOnboardingProfileService("u1", { ...base, avatarMediaId: "m1" });
    expect(vi.mocked(Repo.updateOnboardingProfile).mock.calls[0]![1]).toMatchObject({ avatarUrl: "https://cdn/m1.jpg" });
  });

  it("ignores free-text state, city and country", () => {
    const parsed = UpdateOnboardingProfileSchema.parse({ ...base, state: "Typo Pradesh", city: "X", country: "Y" });
    expect(parsed).not.toHaveProperty("state");
    expect(parsed).not.toHaveProperty("city");
    expect(parsed).not.toHaveProperty("country");
  });

  it("returns the resolved permanent address", async () => {
    vi.mocked(Repo.updateOnboardingProfile).mockResolvedValueOnce({
      id: "u1", email: "a@x.test", name: null, firstName: "Asha", lastName: "Rawat", phone: null,
      address: "12 Civil Lines", permanentAddress: null, permanentSameAsCurrent: true, locationId: null,
      city: null, state: null, country: null, pinCode: null, languages: [], avatarUrl: null, bio: null,
    } as never);
    const result = await Service.updateOnboardingProfileService("u1", { ...base, permanentSameAsCurrent: true });
    expect(result.permanentAddressResolved).toBe("12 Civil Lines");
  });
});

describe("vendor role", () => {
  it("can change while DRAFT or REJECTED", async () => {
    for (const status of ["DRAFT", "REJECTED"]) {
      vi.mocked(Repo.findVendorProfileByUserId).mockResolvedValueOnce(profile(status));
      await expect(Service.updateVendorRoleService("u1", { vendorType: "LOCAL_TRAIL_GUIDE" }))
        .resolves.toMatchObject({ vendorType: "LOCAL_TRAIL_GUIDE" });
    }
  });

  it("is locked after submitting", async () => {
    for (const status of ["PENDING", "APPROVED"]) {
      vi.mocked(Repo.findVendorProfileByUserId).mockResolvedValueOnce(profile(status));
      await expect(Service.updateVendorRoleService("u1", { vendorType: "LOCAL_TRAIL_GUIDE" }))
        .rejects.toMatchObject({ statusCode: 409 });
    }
  });

  it("404s without a vendor profile", async () => {
    vi.mocked(Repo.findVendorProfileByUserId).mockResolvedValueOnce(null);
    await expect(Service.updateVendorRoleService("u1", { vendorType: "MOUNTAINEER" }))
      .rejects.toMatchObject({ statusCode: 404 });
  });
});

describe("document numbers", () => {
  const upload = { title: "Aadhaar Card", issuingOrganization: "UIDAI", certificateMediaId: "m1", issueYear: 2020 };

  beforeEach(() => {
    vi.mocked(Repo.findVendorProfileByUserId).mockResolvedValue(profile("DRAFT"));
  });

  it("never stores an Aadhaar or PAN number", async () => {
    await expect(Service.createUserCertificationService("u1", { ...upload, documentType: "IDENTITY_PROOF", certificateNumber: "1234 5678 9012" } as never))
      .rejects.toMatchObject({ statusCode: 400 });
    expect(Repo.createUserCertification).not.toHaveBeenCalled();
  });

  it("refuses the number on a later edit that only sends the number", async () => {
    vi.mocked(Repo.findUserCertificationById).mockResolvedValue({ id: "d1", userId: "u1", documentType: "IDENTITY_PROOF", certificateUrl: "private://x" } as never);
    await expect(Service.updateUserCertificationService("u1", "d1", { certificateNumber: "1234 5678 9012" } as never)).rejects.toMatchObject({ statusCode: 400 });
    expect(Repo.updateUserCertification).not.toHaveBeenCalled();
  });

  it("keeps the number of a professional certificate", async () => {
    await Service.createUserCertificationService("u1", { ...upload, title: "BMC", documentType: "PROFESSIONAL_CERTIFICATION", certificateNumber: "NIM-1" } as never);
    expect(vi.mocked(Repo.createUserCertification).mock.calls[0]![1]).toMatchObject({ certificateNumber: "NIM-1" });
  });
});

describe("documents", () => {
  it("can't be deleted after submitting", async () => {
    vi.mocked(Repo.findVendorProfileByUserId).mockResolvedValueOnce(profile("PENDING"));
    await expect(Service.deleteUserCertificationService("u1", "c1")).rejects.toMatchObject({ statusCode: 409 });
    expect(Repo.deleteUserCertification).not.toHaveBeenCalled();
  });

  it("can't be deleted by another user", async () => {
    vi.mocked(Repo.findVendorProfileByUserId).mockResolvedValueOnce(profile("DRAFT"));
    vi.mocked(Repo.findUserCertificationById).mockResolvedValueOnce({ id: "c1", userId: "other" } as never);
    await expect(Service.deleteUserCertificationService("u1", "c1")).rejects.toMatchObject({ statusCode: 404 });
  });

  it("submit rejects a trek leader without identity proof and BMC", async () => {
    vi.mocked(Repo.findVendorProfileByUserId).mockResolvedValueOnce(profile("DRAFT"));
    await expect(Service.submitVendorProfileService("u1")).rejects.toMatchObject({
      statusCode: 400,
      message: "Missing required documents: Identity Proof, Basic Mountaineering Course (BMC)",
    });
  });

  it("submit accepts a local guide with only identity proof", async () => {
    vi.mocked(Repo.findVendorProfileByUserId).mockResolvedValueOnce(profile("DRAFT", "LOCAL_TRAIL_GUIDE"));
    vi.mocked(Repo.findUserCertifications).mockResolvedValueOnce([
      { documentType: "IDENTITY_PROOF", title: "Aadhaar Card" },
    ] as never);
    await expect(Service.submitVendorProfileService("u1")).resolves.toMatchObject({ verificationStatus: "PENDING" });
  });
});

describe("expertise", () => {
  const expertise = { experienceYears: 5, treksLed: 20 };

  it("stores region ids and returns them with names", async () => {
    vi.mocked(Repo.findVendorProfileByUserId).mockResolvedValueOnce(profile("DRAFT"));
    const result = await Service.updateVendorExpertiseService("u1", { ...expertise, regionIds: ["STATE:UK", "STATE:HP"] });
    expect(vi.mocked(Repo.updateVendorExpertise).mock.calls[0]![1]).toMatchObject({
      regionIds: ["STATE:UK", "STATE:HP"], regionsWorkedIn: ["Uttarakhand", "Himachal Pradesh"],
    });
    expect(result.regions).toEqual([
      { id: "STATE:UK", name: "Uttarakhand", type: "STATE" },
      { id: "STATE:HP", name: "Himachal Pradesh", type: "STATE" },
    ]);
  });

  it("rejects unknown region ids", async () => {
    vi.mocked(Repo.findVendorProfileByUserId).mockResolvedValueOnce(profile("DRAFT"));
    await expect(Service.updateVendorExpertiseService("u1", { ...expertise, regionIds: ["STATE:NOPE"] }))
      .rejects.toMatchObject({ statusCode: 400 });
  });

  it("still accepts state names during the transition", async () => {
    vi.mocked(Repo.findVendorProfileByUserId).mockResolvedValueOnce(profile("DRAFT"));
    await Service.updateVendorExpertiseService("u1", { ...expertise, regionsWorkedIn: ["uttarakhand"] });
    expect(vi.mocked(Repo.updateVendorExpertise).mock.calls[0]![1]).toMatchObject({ regionIds: ["STATE:UK"] });
  });

  it("is locked after submitting", async () => {
    vi.mocked(Repo.findVendorProfileByUserId).mockResolvedValueOnce(profile("PENDING"));
    await expect(Service.updateVendorExpertiseService("u1", { ...expertise, regionIds: ["STATE:UK"] }))
      .rejects.toMatchObject({ statusCode: 409 });
    expect(Repo.updateVendorExpertise).not.toHaveBeenCalled();
  });
});

describe("experiences", () => {
  it("can't be deleted after submitting", async () => {
    vi.mocked(Repo.findVendorProfileByUserId).mockResolvedValueOnce(profile("PENDING"));
    await expect(Service.deleteUserExperienceService("u1", "e1")).rejects.toMatchObject({ statusCode: 409 });
    expect(Repo.deleteUserExperience).not.toHaveBeenCalled();
  });

  it("can't delete a reviewed experience", async () => {
    vi.mocked(Repo.findVendorProfileByUserId).mockResolvedValueOnce(profile("DRAFT"));
    vi.mocked(Repo.findUserExperienceById).mockResolvedValueOnce({
      id: "e1", userId: "u1", source: "SELF_SUBMITTED", verificationStatus: "APPROVED",
    } as never);
    await expect(Service.deleteUserExperienceService("u1", "e1")).rejects.toMatchObject({ statusCode: 409 });
  });
});
