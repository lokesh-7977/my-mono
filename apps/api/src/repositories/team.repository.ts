import { reaches, teamMaxDifficulty, vendorRoles } from "../utils/vendor-capability.js";
import { tableWindow, textMatch, type TableQuery } from "../utils/table-page.js";
import { toRupees } from "../utils/money.js";
import { prisma } from "../utils/prisma.js";
import { uuidv7 } from "uuidv7";
import type { CreateTeamInput, CreateTeamResponse, MyTeamInvitation, TeamBookingsQuery, TeamBookingsRepositoryData, TeamDashboardRepositoryData, TeamDetailsResponse, TeamInvitationActionResponse, TeamMemberResponse, UpdateTeamInput, UpdateTeamResponse } from "../types/index.js";
import type { TeamInvitation, VendorType } from "@mono/database";

export const createTeam = async (
  data: Omit<CreateTeamInput, "locationId"> & {
    locationId?: string;
    city?: string;
    state?: string;
    country?: string;
  },
  userId: string,
): Promise<CreateTeamResponse> => {
  return prisma.$transaction(async (tx) => {
    const team = await tx.team.create({
      data: {
        id: uuidv7(),
        name: data.name,
        description: data.description,
        logoUrl: data.logoUrl,
        locationId: data.locationId,
        city: data.city,
        state: data.state,
        country: data.country,
        createdByUserId: userId,
      },
    });

    await tx.teamMember.create({
      data: {
        id: uuidv7(),
        teamId: team.id,
        userId,
        role: "OWNER",
        status: "ACTIVE",
        joinedAt: new Date(),
      },
    });

    return team;
  });
};

export const searchApprovedVendors = async (
  query: TableQuery,
) => {
  return prisma.user.findMany({
    where: {
      role: "VENDOR",
      status: "ACTIVE",
      isDeleted: false,

      vendorProfile: {
        is: {
          verificationStatus: "APPROVED",
        },
      },

      ...(query.search && { OR: [{ name: textMatch(query.search) }, { email: textMatch(query.search) }] }),
    },

    select: {
      id: true,
      name: true,
      email: true,
      avatarUrl: true,
      city: true,
      state: true,

      vendorProfile: {
        select: {
          vendorType: true,
          trekRole: true,
          experienceYears: true,
        },
      },
    },

    ...tableWindow(query),

    orderBy: [{ name: "asc" }, { id: "asc" }],
  });
};


export const findActiveTeamId = async (userId: string) => {
  return (await prisma.user.findUnique({ where: { id: userId }, select: { activeTeamId: true } }))?.activeTeamId ?? null;
};

export const saveActiveTeamId = async (userId: string, teamId: string | null) => {
  await prisma.user.update({ where: { id: userId }, data: { activeTeamId: teamId } });
};

export const findTeamById = async (teamId: string) => {
  return prisma.team.findUnique({
    where: {
      id: teamId,
    },
  });
};

export const findTeamMember = async (
  teamId: string,
  userId: string,
) => {
  return prisma.teamMember.findUnique({
    where: {
      teamId_userId: {
        teamId,
        userId,
      },
    },
  });
};

export const findApprovedVendorById = async (
  userId: string,
) => {
  return prisma.user.findFirst({
    where: {
      id: userId,
      role: "VENDOR",
      status: "ACTIVE",
      isDeleted: false,

      vendorProfile: {
        is: {
          verificationStatus: "APPROVED",
        },
      },
    },

    select: {
      id: true,
      name: true,
      email: true,
    },
  });
};

export const findPendingTeamInvitation = async (
  teamId: string,
  invitedUserId: string,
) => {
  return prisma.teamInvitation.findFirst({
    where: {
      teamId,
      invitedUserId,
      status: "PENDING",
    },
  });
};

export const createTeamInvitation = async (
  teamId: string,
  invitedUserId: string,
  email: string,
  invitedByUserId: string,
) => {
  return prisma.teamInvitation.create({
    data: {
      id:uuidv7(),
      teamId,
      invitedUserId,
      email,
      invitedByUserId,
      status: "PENDING",
    },
  });
};

export const findUserByEmail = async (
  email: string,
) => {
  return prisma.user.findUnique({
    where: {
      email,
    },

    select: {
      id: true,
      email: true,
      role: true,
      status: true,
      isDeleted: true,

      vendorProfile: {
        select: {
          verificationStatus: true,
        },
      },
    },
  });
};


export const createOnboardingTeamInvitation = async (
  teamId: string,
  email: string,
  invitedByUserId: string,
  invitedUserId?: string,
) => {
  return prisma.teamInvitation.create({
    data: {
      id :uuidv7(),
      teamId,
      email,
      invitedByUserId,
      invitedUserId: invitedUserId ?? null,
      status: "PENDING",
    },
  });
};

export const findPendingTeamInvitationByEmail = async (
  teamId: string,
  email: string,
) => {
  return prisma.teamInvitation.findFirst({
    where: {
      teamId,
      email,
      status: "PENDING",
    },
  });
};




export const getMyPendingTeamInvitations = async (
  userId: string,
  query: TableQuery,
): Promise<MyTeamInvitation[]> => {
  return prisma.teamInvitation.findMany({
    where: {
      invitedUserId: userId,
      status: "PENDING",
      ...(query.search && { OR: [{ team: { name: textMatch(query.search) } }, { invitedBy: { name: textMatch(query.search) } }] }),
    },

    select: {
      id: true,
      status: true,
      createdAt: true,
      expiresAt: true,

      team: {
        select: {
          id: true,
          name: true,
          logoUrl: true,
          city: true,
          state: true,
          country: true,
        },
      },

      invitedBy: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
    },

    ...tableWindow(query),
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });
};

export const acceptTeamInvitation = async (
  invitationId: string,
  teamId: string,
  userId: string,
): Promise<TeamInvitationActionResponse> => {
  return prisma.$transaction(async (tx) => {
    // A former member keeps their (teamId, userId) row, so coming back reactivates it.
    const membership = { role: "MEMBER" as const, status: "ACTIVE" as const, joinedAt: new Date() };
    await tx.teamMember.upsert({
      where: { teamId_userId: { teamId, userId } },
      create: { id: uuidv7(), teamId, userId, ...membership },
      update: membership,
    });

    const invitation =
      await tx.teamInvitation.update({
        where: {
          id: invitationId,
        },
        data: {
          status: "ACCEPTED",
        },
      });

    return invitation;
  });
};

export const rejectTeamInvitation = async (
  invitationId: string,
): Promise<TeamInvitationActionResponse> => {
  return prisma.teamInvitation.update({
    where: {
      id: invitationId,
    },
    data: {
      status: "REJECTED",
    },
  });
};

export const findTeamInvitationById = async (
  invitationId: string,
): Promise<TeamInvitation | null> => {
  return prisma.teamInvitation.findUnique({
    where: {
      id: invitationId,
    },
  });
};

export const getActiveTeamMembers = async (
  teamId: string,
  query: TableQuery,
): Promise<TeamMemberResponse[]> => {
  return prisma.teamMember.findMany({
    where: {
      teamId,
      status: "ACTIVE",
      ...(query.search && { user: { OR: [{ name: textMatch(query.search) }, { email: textMatch(query.search) }] } }),
    },

    select: {
      id: true,
      role: true,
      status: true,
      joinedAt: true,

      user: {
        select: {
          id: true,
          name: true,
          email: true,
          avatarUrl: true,
          city: true,
          state: true,

          vendorProfile: {
            select: {
              vendorType: true,
              trekRole: true,
              experienceYears: true,
            },
          },
        },
      },
    },

    ...tableWindow(query),
    orderBy: [{ joinedAt: "asc" }, { id: "asc" }],
  });
};


export const getTeamDetailsById = async (
  teamId: string,
): Promise<TeamDetailsResponse | null> => {
  return prisma.team.findUnique({
    where: {
      id: teamId,
    },

    select: {
      id: true,
      name: true,
      description: true,
      logoUrl: true,

      city: true,
      state: true,
      country: true,

      createdByUserId: true,
      createdAt: true,
      updatedAt: true,

      createdBy: {
        select: {
          id: true,
          name: true,
          avatarUrl: true,
        },
      },

      _count: {
        select: {
          members: {
            where: {
              status: "ACTIVE",
            },
          },
          packages: true,
        },
      },
    },
  });
};

export const updateTeam = async (
  teamId: string,
  data: UpdateTeamInput,
): Promise<UpdateTeamResponse> => {
  return prisma.team.update({
    where: {
      id: teamId,
    },

    data,

    select: {
      id: true,
      name: true,
      description: true,
      contactEmail: true,
      contactPhone: true,
      websiteUrl: true,
      locationId: true,
      logoUrl: true,
      city: true,
      state: true,
      country: true,
      createdByUserId: true,
      createdAt: true,
      updatedAt: true,
    },
  });
};

export const findTeamPublicProfileById = async (
  teamId: string,
) => {
  const team = await prisma.team.findFirst({
    where: {
      id: teamId,
    },

    select: {
      id: true,
      name: true,
      description: true,
      logoUrl: true,

      city: true,
      state: true,
      country: true,

      createdAt: true,

      createdBy: {
        select: {
          id: true,
          name: true,
          avatarUrl: true,
        },
      },

      members: {
        where: { status: "ACTIVE" },
        orderBy: {
          joinedAt: "asc",
        },

        select: {
          id: true,
          role: true,

          user: {
            select: {
              id: true,
              name: true,
              avatarUrl: true,

              city: true,
              state: true,
              country: true,

              userExperiences: {
  where: {
    verificationStatus: "APPROVED",
  },
  select: {
    id: true,
    description: true,
    imageUrls: true,
    trekName: true,
    difficulty: true,
    roleDuringTrek: true,
    completedAt: true,
    duration: true,
    altitude: true,
    proofUrl: true,
    verificationStatus: true,
  },
},

userCertifications: {
  where: {
    verificationStatus: "APPROVED",
                documentType: { in: ["PROFESSIONAL_CERTIFICATION", "SAFETY_TRAINING", "PROFESSIONAL_LICENSE"] },
  },
  select: {
    id: true,
    title: true,
    issuingOrganization: true,
    issuedAt: true,
    expiresAt: true,
  },
},
            },
          },
        },
      },

      experiences: {
  orderBy: {
    completedAt: "desc",
  },

  select: {
    id: true,

    packageId: true,
    scheduleId: true,

    trekName: true,
    difficulty: true,

    completedAt: true,
    duration: true,
    altitude: true,

    imageUrls: true,
  },
},

      packages: {
        where: {
          status: "PUBLISHED",
          visibility: "PUBLIC",
        },

        orderBy: {
          createdAt: "desc",
        },

        take: 6,

        select: {
          id: true,
          title: true,
          description: true,
          galleryImages: true,
          masterTrek: { select: { difficulty: true } },
        },
      },
    },
  });

  if (!team) {
    return null;
  }

  return {
    id: team.id,
    name: team.name,
    description: team.description,
    logoUrl: team.logoUrl,
    city: team.city,
    state: team.state,
    country: team.country,
    owner: team.createdBy,
    members: team.members,
    experiences: team.experiences,
    packages: team.packages,
    createdAt: team.createdAt,
  };
};

export const getTeamDashboardData = async (
  teamId: string,
  now: Date,
): Promise<TeamDashboardRepositoryData> => {
  const packageOwner = {
    teamId,
  };

  const [
    successfulPayments,
    confirmedBookingParticipants,
    pendingBookingsCount,
    activeTreksCount,
    pendingBookings,
    activeTreks,
  ] = await Promise.all([
    prisma.payment.findMany({
      where: {
        status: "SUCCESS",

        booking: {
          schedule: {
            package: packageOwner,
          },
        },
      },

      select: {
        amountPaise: true,
        paidAt: true,
      },
    }),

    prisma.packageBooking.findMany({
      where: {
        status: {
          in: ["CONFIRMED", "COMPLETED"],
        },

        schedule: {
          package: packageOwner,
        },
      },

      select: {
        adultCount: true,
        childCount: true,
      },
    }),

    prisma.packageBooking.count({
      where: {
        status: "PENDING",

        schedule: {
          package: packageOwner,
        },
      },
    }),

    prisma.packageSchedule.count({
      where: {
        status: "OPEN",

        startDate: {
          gte: now,
        },

        package: {
          ...packageOwner,
          status: "PUBLISHED",
          visibility: "PUBLIC",
        },
      },
    }),

    prisma.packageBooking.findMany({
      where: {
        status: "PENDING",

        schedule: {
          package: packageOwner,
        },
      },

      orderBy: [
        { bookedAt: "desc" },
        { id: "desc" },
      ],

      take: 5,

      select: {
        id: true,
        adultCount: true,
        childCount: true,
        totalAmount: true,
        currency: true,
        status: true,
        bookedAt: true,

        user: {
          select: {
            id: true,
            name: true,
            avatarUrl: true,
          },
        },

        schedule: {
          select: {
            package: {
              select: {
                id: true,
                title: true,
              },
            },
          },
        },
      },
    }),

    prisma.packageSchedule.findMany({
      where: {
        status: "OPEN",

        startDate: {
          gte: now,
        },

        package: {
          ...packageOwner,
          status: "PUBLISHED",
          visibility: "PUBLIC",
        },
      },

      orderBy: {
        startDate: "asc",
      },

      take: 6,

      select: {
        id: true,
        startDate: true,
        endDate: true,
        availableSeats: true,
        maxParticipants: true,
        status: true,

        package: {
          select: {
            id: true,
            title: true,
            galleryImages: true,
          },
        },
      },
    }),
  ]);

  return {
    successfulPayments,
    confirmedBookingParticipants,
    pendingBookingsCount,
    activeTreksCount,

    pendingBookings: pendingBookings.map(
      (booking) => ({
        bookingId: booking.id,

        trekker: booking.user,

        package:
          booking.schedule.package,

        participantCount:
          booking.adultCount +
          booking.childCount,

        totalAmount: booking.totalAmount,
        currency: booking.currency,
        bookingStatus: booking.status,
        bookedAt: booking.bookedAt,
      }),
    ),

    activeTreks: activeTreks.map(
      (schedule) => ({
        scheduleId: schedule.id,

        package: schedule.package,

        startDate: schedule.startDate,
        endDate: schedule.endDate,

        bookedSeats:
          schedule.maxParticipants -
          schedule.availableSeats,

        availableSeats:
          schedule.availableSeats,

        maxParticipants:
          schedule.maxParticipants,

        status: schedule.status,
      }),
    ),
  };
};


export const getTeamBookingsData = async (
  teamId: string,
  query: TeamBookingsQuery,
  now: Date,
): Promise<TeamBookingsRepositoryData> => {
  const packageFilter = {
    teamId,
  };

  const startDateFilter =
    query.dateFrom || query.dateTo
      ? {
          startDate: {
            ...(query.dateFrom && { gte: new Date(query.dateFrom) }),
            ...(query.dateTo && { lte: new Date(query.dateTo) }),
          },
        }
      : {};

  const where = {
    ...(query.search && { OR: [
      { id: textMatch(query.search) }, { user: { name: textMatch(query.search) } },
      { schedule: { package: { title: textMatch(query.search) } } },
    ] }),
    ...(query.status && {
      status: query.status,
    }),
    schedule: {
      ...startDateFilter,
      package: packageFilter,
    },
  };

  const [
    bookings,
    totalBookings,
    pendingBookings,
    revenue,
    upcomingTreks,
  ] = await Promise.all([
    prisma.packageBooking.findMany({
      where,

      ...tableWindow(query),

      orderBy: [
        { bookedAt: "desc" },
        { id: "desc" },
      ],

      select: {
        id: true,
        adultCount: true,
        childCount: true,
        childAges: true,
        totalAmount: true,
        currency: true,
        status: true,
        bookedAt: true,

        user: {
          select: {
            id: true,
            name: true,
            avatarUrl: true,
          },
        },

        schedule: {
          select: {
            id: true,
            startDate: true,
            endDate: true,

            package: {
              select: {
                id: true,
                title: true,
              },
            },
          },
        },
      },
    }),

    prisma.packageBooking.count({
      where,
    }),

    prisma.packageBooking.count({
      where: {
        ...where,
        status: "PENDING",
      },
    }),

    prisma.payment.aggregate({
      where: {
        status: "SUCCESS",

        booking: {
          status: {
            in: [
              "CONFIRMED",
              "COMPLETED",
            ],
          },

          schedule: {
            package: packageFilter,
          },
        },
      },

      _sum: {
        amountPaise: true,
      },
    }),

    prisma.packageSchedule.count({
      where: {
        status: "OPEN",

        startDate: {
          gte: now,
        },

        package: {
          ...packageFilter,
          status: "PUBLISHED",
          visibility: "PUBLIC",
        },
      },
    }),
  ]);

  return {
    bookings: bookings.map(
      (booking) => ({
        bookingId: booking.id,

        trekker: booking.user,

        package:
          booking.schedule.package,

        schedule: {
          id: booking.schedule.id,
          startDate:
            booking.schedule.startDate,
          endDate:
            booking.schedule.endDate,
        },

        adultCount:
          booking.adultCount,

        childCount:
          booking.childCount,

        childAges:
          booking.childAges,

        participantCount:
          booking.adultCount +
          booking.childCount,

        totalAmount:
          booking.totalAmount,

        currency:
          booking.currency,

        status:
          booking.status,

        bookedAt:
          booking.bookedAt,
      }),
    ),

    totalBookings,

    pendingBookings,

    confirmedRevenue:
      toRupees(revenue._sum.amountPaise ?? 0),

    upcomingTreks,
  };
};

export const findTeamAccess = async (
  teamId: string,
  userId: string,
) => {
  return prisma.team.findFirst({
    where: {
      id: teamId,

      OR: [
        {
          createdByUserId: userId,
        },
        {
          members: {
            some: {
              userId,
              status: "ACTIVE",
            },
          },
        },
      ],
    },

    select: {
      id: true,
      createdByUserId: true,
    },
  });
};

/** Active members who count for a team's trek level: approved vendors. */
const levelMembersSelect = {
  where: {
    status: "ACTIVE" as const,
    user: {
      role: "VENDOR" as const,
      status: "ACTIVE" as const,
      isDeleted: false,
      vendorProfile: { is: { verificationStatus: "APPROVED" as const } },
    },
  },
  select: { user: { select: { vendorProfile: { select: { vendorType: true, trekRole: true } } } } },
};

/** Teams the user is an active member of, for the account switcher (team-accounts-checklist.md §3). */
export const findMyTeams = async (userId: string) => {
  return prisma.teamMember.findMany({
    where: { userId, status: "ACTIVE" },
    orderBy: [{ joinedAt: "asc" }, { id: "asc" }],
    select: {
      role: true,
      joinedAt: true,
      team: {
        select: {
          id: true,
          name: true,
          logoUrl: true,
          members: levelMembersSelect,
        },
      },
    },
  });
};

/** Vendor roles of a team's approved active members. */
export const findTeamLevelMemberTypes = async (teamId: string) => {
  const members = await prisma.teamMember.findMany({
    where: { teamId, ...levelMembersSelect.where },
    select: levelMembersSelect.select,
  });

  return members.flatMap((member) => vendorRoles(member.user.vendorProfile));
};

/** The same for several teams at once; a team without approved members has no entry. */
export const findTeamsMemberRoles = async (teamIds: string[]) => {
  const members = await prisma.teamMember.findMany({
    where: { teamId: { in: teamIds }, ...levelMembersSelect.where },
    select: { teamId: true, ...levelMembersSelect.select },
  });
  const roles = new Map<string, VendorType[]>();

  for (const { teamId, user } of members) {
    roles.set(teamId, [...(roles.get(teamId) ?? []), ...vendorRoles(user.vendorProfile)]);
  }

  return roles;
};

/** Ends a membership: LEFT when the member leaves, REMOVED when the owner removes them. */
export const endTeamMembership = async (memberId: string, status: "LEFT" | "REMOVED") => {
  return prisma.teamMember.update({
    where: { id: memberId },
    data: { status },
    select: { id: true, teamId: true, userId: true, role: true, status: true, updatedAt: true },
  });
};

/** Makes another active member the owner; the old owner stays a member. */
export const transferTeamOwnership = async (fromMemberId: string, toMemberId: string) => {
  return prisma.$transaction(async (tx) => {
    await tx.teamMember.update({ where: { id: fromMemberId }, data: { role: "MEMBER" } });
    return tx.teamMember.update({
      where: { id: toMemberId },
      data: { role: "OWNER" },
      select: { id: true, teamId: true, userId: true, role: true, status: true, updatedAt: true },
    });
  });
};

/** Who to write to about a team: its current owner. */
export const findTeamOwnerContact = async (teamId: string) => {
  const team = await prisma.team.findUnique({
    where: { id: teamId },
    select: {
      name: true,
      createdBy: { select: { email: true } },
      members: { where: { role: "OWNER", status: "ACTIVE" }, select: { user: { select: { email: true } } }, take: 1 },
    },
  });

  return team && { teamName: team.name, email: team.members[0]?.user.email ?? team.createdBy.email };
};

export async function membershipImpact(teamId: string, leavingUserId: string) {
  const [members, packages] = await Promise.all([
    prisma.teamMember.findMany({ where: { teamId, ...levelMembersSelect.where }, select: { userId: true, ...levelMembersSelect.select } }),
    prisma.package.findMany({ where: { teamId, status: "PUBLISHED" }, select: { id: true, title: true, masterTrek: { select: { difficulty: true } } } }),
  ]);
  const before = teamMaxDifficulty(members.flatMap(m => vendorRoles(m.user.vendorProfile)));
  const after = teamMaxDifficulty(members.filter(m => m.userId !== leavingUserId).flatMap(m => vendorRoles(m.user.vendorProfile)));
  return packages.filter(pkg => before && reaches(before.maxDifficulty, pkg.masterTrek.difficulty) && (!after || !reaches(after.maxDifficulty, pkg.masterTrek.difficulty))).map(({ id, title }) => ({ id, title }));
}
