// onboarding-profile-checklist.md §2-§6, language-options-checklist.md §4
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
  deleteUserCertification: vi.fn(),
  findUserExperienceById: vi.fn(),
  deleteUserExperience: vi.fn(),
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
vi.mock("./media-ownership.service.js", () => ({ assertOwnUploads: vi.fn(async () => undefined) }));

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
    expect(Media.assertOwnUploads).toHaveBeenCalledWith("u1", ["https://cdn/a.jpg"], "AVATAR", ["https://google/pic.jpg"]);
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

  it("submit rejects a trek leader without identity proof and mountaineering certification", async () => {
    vi.mocked(Repo.findVendorProfileByUserId).mockResolvedValueOnce(profile("DRAFT"));
    await expect(Service.submitVendorProfileService("u1")).rejects.toMatchObject({
      statusCode: 400,
      message: "Missing required documents: Identity Proof, Mountaineering Certification",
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

describe("experiences", () => {
  it("can't delete a reviewed experience", async () => {
    vi.mocked(Repo.findUserExperienceById).mockResolvedValueOnce({
      id: "e1", userId: "u1", source: "SELF_SUBMITTED", verificationStatus: "APPROVED",
    } as never);
    await expect(Service.deleteUserExperienceService("u1", "e1")).rejects.toMatchObject({ statusCode: 409 });
  });
});
