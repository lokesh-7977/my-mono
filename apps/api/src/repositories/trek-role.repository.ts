/** Trek role upgrades (trek-access-checklist.md §3). */
import { uuidv7 } from "uuidv7";
import type { VendorType } from "@mono/database";
import { prisma } from "../utils/prisma.js";
import { CustomError } from "../utils/custom-error.js";
import { tableWindow, textMatch, type TableQuery } from "../utils/table-page.js";
import type { UserCertificationData } from "../types/index.js";

const requestSelect = {
  id: true,
  requestedRole: true,
  status: true,
  rejectionReason: true,
  reviewedAt: true,
  createdAt: true,
} as const;

const documentSelect = {
  id: true,
  documentType: true,
  title: true,
  issuingOrganization: true,
  issuedAt: true,
  expiresAt: true,
  verificationStatus: true,
} as const;

/** The vendor's roles and the documents staff have already approved. */
export const findTrekRoleProfile = async (userId: string) => {
  const profile = await prisma.vendorProfile.findUnique({
    where: { userId },
    select: {
      vendorType: true,
      trekRole: true,
      verificationStatus: true,
      user: {
        select: {
          userCertifications: { where: { verificationStatus: "APPROVED" }, select: { documentType: true, title: true } },
        },
      },
    },
  });

  if (!profile) return null;

  const { user, ...roles } = profile;
  return { ...roles, documents: user.userCertifications };
};

export const createTrekRoleRequest = async (
  userId: string,
  requestedRole: VendorType,
  documents: Array<UserCertificationData & { title: string; issuingOrganization: string; certificateUrl: string }>,
) => {
  return prisma.$transaction(async (tx) => {
    // Writing the profile makes two simultaneous requests conflict.
    await tx.vendorProfile.updateMany({ where: { userId }, data: { updatedAt: new Date() } });

    if (await tx.trekRoleRequest.count({ where: { userId, status: "PENDING" } })) {
      throw new CustomError("You already have a trek role request under review", 409);
    }

    const request = await tx.trekRoleRequest.create({
      data: { id: uuidv7(), userId, requestedRole },
      select: requestSelect,
    });

    if (documents.length) {
      await tx.userCertification.createMany({
        data: documents.map((document) => ({ ...document, id: uuidv7(), userId, trekRoleRequestId: request.id })),
      });
    }

    return request;
  });
};

export const findOwnTrekRoleRequests = async (userId: string) => {
  return prisma.trekRoleRequest.findMany({
    where: { userId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: { ...requestSelect, certifications: { select: documentSelect } },
  });
};

/** Oldest first. Documents carry no file link: staff open them with GET /api/upload/certifications/{id}/download. */
export const findTrekRoleRequests = async (query: TableQuery & { status: "PENDING" | "APPROVED" | "REJECTED" }) => {
  return prisma.trekRoleRequest.findMany({
    where: {
      status: query.status,
      ...(query.search && { user: { OR: [{ name: textMatch(query.search) }, { email: textMatch(query.search) }] } }),
    },
    ...tableWindow(query),
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: {
      ...requestSelect,
      certifications: { select: documentSelect },
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          avatarUrl: true,
          vendorProfile: { select: { vendorType: true, trekRole: true, experienceYears: true, treksLed: true } },
        },
      },
    },
  });
};

export const findTrekRoleRequest = async (id: string) => {
  return prisma.trekRoleRequest.findUnique({
    where: { id },
    select: { ...requestSelect, userId: true, user: { select: { email: true } } },
  });
};

/** Adds the trek role next to the onboarding role; null when the request was already decided. */
export const approveTrekRoleRequest = async (id: string, reviewerId: string): Promise<{ teamIds: string[] } | null> => {
  return prisma.$transaction(async (tx) => {
    const now = new Date();
    const claim = await tx.trekRoleRequest.updateMany({
      where: { id, status: "PENDING" },
      data: { status: "APPROVED", reviewedByUserId: reviewerId, reviewedAt: now },
    });

    if (claim.count !== 1) return null;

    const { userId, requestedRole } = await tx.trekRoleRequest.findUniqueOrThrow({
      where: { id },
      select: { userId: true, requestedRole: true },
    });

    await tx.vendorProfile.update({ where: { userId }, data: { trekRole: requestedRole } });
    await tx.userCertification.updateMany({
      where: { trekRoleRequestId: id },
      data: { verificationStatus: "APPROVED", verifiedAt: now },
    });

    const memberships = await tx.teamMember.findMany({ where: { userId, status: "ACTIVE" }, select: { teamId: true } });
    return { teamIds: memberships.map(({ teamId }) => teamId) };
  });
};

export const rejectTrekRoleRequest = async (id: string, reviewerId: string, rejectionReason: string): Promise<boolean> => {
  return prisma.$transaction(async (tx) => {
    const claim = await tx.trekRoleRequest.updateMany({
      where: { id, status: "PENDING" },
      data: { status: "REJECTED", rejectionReason, reviewedByUserId: reviewerId, reviewedAt: new Date() },
    });

    if (claim.count !== 1) return false;

    await tx.userCertification.updateMany({ where: { trekRoleRequestId: id }, data: { verificationStatus: "REJECTED" } });
    return true;
  });
};
