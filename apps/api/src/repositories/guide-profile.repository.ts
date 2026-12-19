/** Data for the public trek-leader card (package-guide-profile-checklist.md). */
import { prisma } from "../utils/prisma.js";

export const findGuideProfileData = async (userId: string) => {
  const [certifications, badges, vendorProfile, reviews] = await Promise.all([
    prisma.userCertification.findMany({
      where: { userId, verificationStatus: "APPROVED", documentType: { in: ["PROFESSIONAL_CERTIFICATION", "SAFETY_TRAINING", "PROFESSIONAL_LICENSE"] } },
      select: { title: true },
      orderBy: { issuedAt: "desc" },
    }),
    prisma.userBadge.findMany({
      where: { userId },
      select: { badge: { select: { name: true } } },
      orderBy: { awardedAt: "desc" },
    }),
    prisma.vendorProfile.findUnique({
      where: { userId },
      select: { vendorType: true, trekRole: true, experienceYears: true, bio: true, verificationStatus: true },
    }),
    // Guide-level: reviews across all of the guide's published packages.
    prisma.review.findMany({
      where: { package: { createdByUserId: userId, status: "PUBLISHED" } },
      select: { rating: true, comment: true, createdAt: true },
    }),
  ]);

  return { certifications, badges, vendorProfile, reviews };
};

export type GuideProfileData = Awaited<ReturnType<typeof findGuideProfileData>>;
