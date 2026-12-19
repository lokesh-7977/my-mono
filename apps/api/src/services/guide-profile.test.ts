/** apps/docs/checklists/done/package/package-guide-profile-checklist.md */
import { describe, expect, it, vi } from "vitest";

vi.mock("../utils/prisma.js", () => ({ prisma: {} }));

const { buildGuideProfile, QUOTE_MIN_LENGTH } = await import("./guide-profile.service.js");

const longComment = (text: string) => text.padEnd(QUOTE_MIN_LENGTH, ".");

describe("buildGuideProfile", () => {
  const base = {
    certifications: [{ title: "Basic Mountaineering Course" }, { title: "Wilderness First Aid" }],
    badges: [{ badge: { name: "Verified Guide" } }, { badge: { name: "Wilderness First Aid" } }],
    vendorProfile: { experienceYears: 6, bio: "  Leads Garhwal treks.  ", verificationStatus: "APPROVED" },
    reviews: [
      { rating: 5, comment: longComment("Asha knew every bend of the trail"), createdAt: new Date("2026-10-01") },
      { rating: 5, comment: longComment("Older five star review with enough words"), createdAt: new Date("2026-06-01") },
      { rating: 3, comment: longComment("Okay trip overall, the food was average"), createdAt: new Date("2026-11-01") },
      { rating: 4, comment: "Short", createdAt: new Date("2026-11-20") },
    ],
  };

  it("combines verified certificates and awarded badges into unique chips", () => {
    expect(buildGuideProfile(base as never).badges).toEqual([
      "Basic Mountaineering Course",
      "Wilderness First Aid",
      "Verified Guide",
    ]);
  });

  it("computes guide-level rating and review count", () => {
    const profile = buildGuideProfile(base as never);
    expect(profile.rating).toBe(4.3);
    expect(profile.reviewCount).toBe(4);
  });

  it("quotes the highest-rated, most recent review that is long enough", () => {
    expect(buildGuideProfile(base as never).quote).toBe(longComment("Asha knew every bend of the trail"));
  });

  it("shows experience years only for approved vendors", () => {
    expect(buildGuideProfile(base as never).experienceYears).toBe(6);
    expect(
      buildGuideProfile({ ...base, vendorProfile: { experienceYears: 6, verificationStatus: "PENDING" } } as never).experienceYears,
    ).toBeNull();
  });

  it("shows the bio only for approved vendors, trimmed", () => {
    expect(buildGuideProfile(base as never).bio).toBe("Leads Garhwal treks.");
    expect(
      buildGuideProfile({ ...base, vendorProfile: { ...base.vendorProfile, verificationStatus: "PENDING" } } as never).bio,
    ).toBeNull();
    expect(buildGuideProfile({ ...base, vendorProfile: { ...base.vendorProfile, bio: "   " } } as never).bio).toBeNull();
  });

  it("renders a new guide with nothing but name and photo", () => {
    expect(buildGuideProfile({ certifications: [], badges: [], vendorProfile: null, reviews: [] } as never)).toEqual({
      badges: [],
      roles: [],
      experienceYears: null,
      bio: null,
      rating: null,
      reviewCount: 0,
      quote: null,
    });
  });
});
