import { tableWindow, textMatch, type TableQuery } from "../utils/table-page.js";
import { prisma } from "../utils/prisma.js";
import type {
  StoredVendorApplication,
  PendingVendorApplicationResponse,
  RejectVendorApplicationInput,
  VendorApplicationDetailsResponse,
  VendorReviewResponse,
} from "../types/index.js";

export const getPendingVendorApplications = async (query: TableQuery): Promise<
  PendingVendorApplicationResponse[]
> => {
  return prisma.vendorProfile.findMany({
    where: {
      verificationStatus: "PENDING",
      ...(query.search && { user: { OR: [{ name: textMatch(query.search) }, { email: textMatch(query.search) }] } }),
    },
    select: {
      id: true,
      userId: true,
      vendorType: true,
      verificationStatus: true,
      submittedAt: true,
      user: {
        select: {
          name: true,
          email: true,
          avatarUrl: true,
          city: true,
          state: true,
        },
      },
    },
    ...tableWindow(query),
    orderBy: [{ submittedAt: "asc" }, { id: "asc" }],
  });
};

export const getVendorApplicationByUserId = async (
  userId: string,
): Promise<StoredVendorApplication | null> => {
  return prisma.vendorProfile.findUnique({
    where: {
      userId,
    },
    select: {
      id: true,
      userId: true,
      vendorType: true,
      experienceYears: true,
      treksLed: true,
      regionsWorkedIn: true,
      regionIds: true,
      isAgeEligible: true,
      hasRequiredExperience: true,
      hasFirstAidCertification: true,
      hasSmartphoneAndWhatsApp: true,
      agreesToInsuranceTerms: true,
      agreesToSafetyStandards: true,
      verificationStatus: true,
      submittedAt: true,
      user: {
        select: {
          name: true,
          email: true,
          phone: true,
          avatarUrl: true,
          address: true,
          permanentSameAsCurrent: true,
          permanentAddress: true,
          city: true,
          state: true,
          country: true,
          pinCode: true,
          languages: true,
          userExperiences: {
            select: {
              id: true,
              description: true,
              imageUrls: true,
              verificationStatus: true,
            },
          },
          userCertifications: {
            select: {
              id: true,
              title: true,
              issuingOrganization: true,
              certificateNumber: true,
              certificateUrl: true,
              issuedAt: true,
              expiresAt: true,
              verificationStatus: true,
            },
          },
        },
      },
    },
  });
};

export const approveVendorApplication = async (
  userId: string,
): Promise<VendorReviewResponse> => {
  return prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({
      where: {
        id: userId,
      },
      select: {
        email: true,
      },
    });

    const approvedAt = new Date();

    const vendorProfile =
      await tx.vendorProfile.update({
        where: {
          userId,
        },

        data: {
          verificationStatus: "APPROVED",
          verifiedAt: approvedAt,
          rejectionReason: null,
        },

        select: {
          id: true,
          userId: true,
          verificationStatus: true,
          verifiedAt: true,
          rejectionReason: true,
        },
      });

    await tx.user.update({
      where: {
        id: userId,
      },

      data: {
        role: "VENDOR",
      },
    });

    // Approve all pending experiences submitted
    // as part of this vendor application.
    await tx.userExperience.updateMany({
      where: {
        userId,
        verificationStatus: "PENDING",
      },

      data: {
        verificationStatus: "APPROVED",
      },
    });

    // Approve all pending certifications submitted
    // as part of this vendor application.
    await tx.userCertification.updateMany({
      where: {
        userId,
        verificationStatus: "PENDING",
      },

      data: {
        verificationStatus: "APPROVED",
        verifiedAt: approvedAt,
      },
    });

    if (user?.email) {
      await tx.teamInvitation.updateMany({
        where: {
          email: user.email,
          status: "PENDING",
          invitedUserId: null,
        },

        data: {
          invitedUserId: userId,
        },
      });
    }

    return vendorProfile;
  });
};
export const rejectVendorApplication = async (
  userId: string,
  data: RejectVendorApplicationInput,
): Promise<VendorReviewResponse> => {
  return prisma.vendorProfile.update({
    where: {
      userId,
    },
    data: {
      verificationStatus: "REJECTED",
      rejectionReason: data.rejectionReason,
      verifiedAt: null,
    },
    select: {
      id: true,
      userId: true,
      verificationStatus: true,
      verifiedAt: true,
      rejectionReason: true,
    },
  });
};

