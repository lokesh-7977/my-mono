/**
 * Public trek-leader card on the package page.
 * apps/docs/checklists/done/package/package-guide-profile-checklist.md
 * Only public-safe fields: no contact details, nothing unverified.
 */
import { findGuideProfileData, type GuideProfileData } from "../repositories/guide-profile.repository.js";
import type { GuideProfile } from "../types/package.js";
import { vendorRoles } from "../utils/vendor-capability.js";

/** A testimonial must be at least this long to be quoted. */
export const QUOTE_MIN_LENGTH = 40;

export const buildGuideProfile = (data: GuideProfileData): GuideProfile => {
  const badges = [
    ...new Set([
      ...data.certifications.map((cert) => cert.title.trim()),
      ...data.badges.map((entry) => entry.badge.name.trim()),
    ].filter(Boolean)),
  ];

  const reviewCount = data.reviews.length;
  const rating = reviewCount
    ? Math.round((data.reviews.reduce((sum, r) => sum + r.rating, 0) / reviewCount) * 10) / 10
    : null;

  const quote =
    [...data.reviews]
      .filter((review) => (review.comment?.trim().length ?? 0) >= QUOTE_MIN_LENGTH)
      .sort((a, b) => b.rating - a.rating || new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0]
      ?.comment?.trim() ?? null;

  return {
    badges,
    roles: data.vendorProfile?.verificationStatus === "APPROVED" ? vendorRoles(data.vendorProfile) : [],
    // Self-declared years are shown only once the vendor profile is approved.
    experienceYears:
      data.vendorProfile?.verificationStatus === "APPROVED"
        ? (data.vendorProfile.experienceYears ?? null)
        : null,
    // Self-written, so held to the same approval rule as experience years.
    bio:
      data.vendorProfile?.verificationStatus === "APPROVED"
        ? data.vendorProfile.bio?.trim() || null
        : null,
    rating,
    reviewCount,
    quote,
  };
};

export const getGuideProfileService = async (userId: string): Promise<GuideProfile> =>
  buildGuideProfile(await findGuideProfileData(userId));
