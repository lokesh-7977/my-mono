import { findLanguagesByCodes } from "./language.repository.js";
import type { VendorBookingsQuery, VendorBookingsRepositoryData, VendorDashboardRepositoryData } from "../types/index.js";
import { startingFare } from "../utils/starting-price.js";
import { toRupees } from "../utils/money.js";
import { prisma } from "../utils/prisma.js";


export const findVendorPublicProfileById = async (
  vendorId: string,
) => {
  const vendorProfile =
    await prisma.vendorProfile.findFirst({
      where: {
        id: vendorId,

        verificationStatus: "APPROVED",

        user: {
          is: {
            role: "VENDOR",
            isDeleted: false,
          },
        },
      },

      select: {
        id: true,

        vendorType: true,
        trekRole: true,
        experienceYears: true,
        treksLed: true,
        regionsWorkedIn: true,
        // Written during vendor onboarding; the public bio.
        bio: true,

        user: {
          select: {
            id: true,
            name: true,
            avatarUrl: true,
            bio: true,

            city: true,
            state: true,
            country: true,

            languages: true,

            userExperiences: {
              where: {
                verificationStatus: "APPROVED",
              },

              orderBy: {
                completedAt: "desc",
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

                source: true,
                packageId: true,
                scheduleId: true,
              },
            },

            userCertifications: {
              where: {
                verificationStatus: "APPROVED",
                documentType: { in: ["PROFESSIONAL_CERTIFICATION", "SAFETY_TRAINING", "PROFESSIONAL_LICENSE"] },
              },

              orderBy: {
                issuedAt: "desc",
              },

              select: {
                id: true,
                title: true,
                issuingOrganization: true,
                issuedAt: true,
                expiresAt: true,
              },
            },

            userBadges: {
              orderBy: {
                awardedAt: "desc",
              },

              select: {
                badge: {
                  select: {
                    id: true,
                    name: true,
                    description: true,
                    iconUrl: true,
                  },
                },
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
                // Card fields, so the profile page needs no request per package.
                durationDays: true,
                durationHours: true,
                itineraryType: true,
                distanceKm: true,
                difficulty: true,
                teamId: true,
                masterTrek: { select: { name: true, slug: true, maxAltitude: true, difficulty: true } },
                schedules: {
                  where: { status: "OPEN", startDate: { gt: new Date() } },
                  select: { price: true, adultPrice: true, childPrice: true, currency: true },
                },
              },
            },
          },
        },
      },
    });

  if (!vendorProfile) {
    return null;
  }

  const user = vendorProfile.user;

  return {
    // IMPORTANT:
    // Public vendor profile ID = VendorProfile.id
    id: vendorProfile.id,

    name: user.name,
    avatarUrl: user.avatarUrl,
    // Vendor onboarding writes VendorProfile.bio; older accounts may only have User.bio.
    bio: vendorProfile.bio ?? user.bio,

    location: {
      city: user.city,
      state: user.state,
      country: user.country,
    },

    languages: (await findLanguagesByCodes(user.languages)).map(({ code, name }) => ({ code, name })),

    professionalInfo: {
      vendorType: vendorProfile.vendorType,
      trekRole: vendorProfile.trekRole,

      experienceYears:
        vendorProfile.experienceYears,

      treksLed: vendorProfile.treksLed,

      regionsWorkedIn:
        vendorProfile.regionsWorkedIn,
    },

    experiences: user.userExperiences,

    certifications:
      user.userCertifications,

    badges: user.userBadges.map(
      (userBadge) => userBadge.badge,
    ),

    packages: user.packages.map(({ schedules, masterTrek, ...pkg }) => {
      return {
        ...pkg,
        trek: masterTrek,
        ...startingFare(schedules),
      };
    }),
  };
};


export const getVendorDashboardData = async (
  userId: string,
  now: Date,
): Promise<VendorDashboardRepositoryData> => {
 const packageOwner = {
  createdByUserId: userId,
   OR: [
    { teamId: null },
    {
      teamId: {
        isSet: false,
      },
    },
  ],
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
    pendingBookings: pendingBookings.map((booking) => ({
      bookingId: booking.id,
      trekker: booking.user,
      package: booking.schedule.package,
      participantCount:
        booking.adultCount + booking.childCount,
      totalAmount: booking.totalAmount,
      currency: booking.currency,
      bookingStatus: booking.status,
      bookedAt: booking.bookedAt,
    })),
    activeTreks: activeTreks.map((schedule) => ({
      scheduleId: schedule.id,
      package: schedule.package,
      startDate: schedule.startDate,
      endDate: schedule.endDate,
      bookedSeats:
        schedule.maxParticipants -
        schedule.availableSeats,
      availableSeats: schedule.availableSeats,
      maxParticipants: schedule.maxParticipants,
      status: schedule.status,
    })),
  };
};

export const getVendorBookingsData = async (
  userId: string,
  query: VendorBookingsQuery,
  now: Date,
): Promise<VendorBookingsRepositoryData> => {
  const packageFilter = {
    ...(query.teamId ? { teamId: query.teamId } : { createdByUserId: userId, OR: [{ teamId: null }, { teamId: { isSet: false } }] }),
    ...(query.packageId && { id: query.packageId }),
  };
  const revenueBetween = (startDays: number, endDays: number) => prisma.payment.aggregate({
    where: { status: "SUCCESS", paidAt: { gte: new Date(now.getTime() - startDays * 86400000), lt: new Date(now.getTime() - endDays * 86400000) }, booking: { schedule: { package: packageFilter } } },
    _sum: { amountPaise: true },
  });

  const where = {
    ...(query.status && { status: query.status }),
    ...(query.search && {
      OR: [
        {
          id: {
            contains: query.search,
          },
        },
        {
          user: {
            name: {
              contains: query.search,
              mode: "insensitive" as const,
            },
          },
        },
        {
          schedule: {
            package: {
              ...packageFilter,
              title: {
                contains: query.search,
                mode: "insensitive" as const,
              },
            },
          },
        },
      ],
    }),
    schedule: {
      package: packageFilter,
    },
  };

  const [bookings, totalBookings, pendingBookings, revenue, upcomingTreks, current, previous] =
    await Promise.all([
      prisma.packageBooking.findMany({
        where,
        take: query.limit + 1,
        ...(query.cursor
          ? {
              cursor: {
                id: query.cursor,
              },
              skip: 1,
            }
          : {}),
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
      prisma.packageBooking.count({ where }),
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
              in: ["CONFIRMED", "COMPLETED"],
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
      revenueBetween(30, 0), revenueBetween(60, 30),
    ]);

  return {
    bookings: bookings.map((booking) => ({
      bookingId: booking.id,
      trekker: booking.user,
      package: booking.schedule.package,
      schedule: {
        id: booking.schedule.id,
        startDate: booking.schedule.startDate,
        endDate: booking.schedule.endDate,
      },
      adultCount: booking.adultCount,
      childCount: booking.childCount,
      childAges: booking.childAges,
      participantCount:
        booking.adultCount + booking.childCount,
      totalAmount: booking.totalAmount,
      currency: booking.currency,
      status: booking.status,
      bookedAt: booking.bookedAt,
    })),
    totalBookings,
    pendingBookings,
    revenueLast30Days: toRupees(current._sum.amountPaise ?? 0),
    revenueChangePercent: previous._sum.amountPaise ? Math.round(((current._sum.amountPaise ?? 0) / previous._sum.amountPaise - 1) * 100) : null,
    confirmedRevenue: toRupees(revenue._sum.amountPaise ?? 0),
    upcomingTreks,
  };
};