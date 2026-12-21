import { textMatch } from "../utils/table-page.js";
import {prisma} from "../utils/prisma.js";
import type { TrekStatus } from "@mono/database";
import type { MasterTrekListItemResponse, MasterTrekVendorListItemResponse, MasterTrekVendorResponse } from "../types/index.js";

export const findMasterTrekById = async (trekId: string) => {
  return prisma.masterTrek.findUnique({
    where: {
      id: trekId,
    },
  });
};

export const createActivity = async (
  id: string,
  name: string,
  description?: string,
  iconUrl?: string,
) => {
  return prisma.activity.upsert({
    where: {
      name,
    },

    update: {
      description,
      iconUrl,
    },

    create: {
      id,
      name,
      description,
      iconUrl,
      trekIds: [],
      itineraryDayIds: [],
    },
  });
};

export const createMasterTrekRepo = async (data: any) => {
  return prisma.masterTrek.create({
    data,
  });
};

export const addTrekToActivities = async (
  activityIds: string[],
  trekId: string,
) => {
  return Promise.all(
    activityIds.map((activityId) =>
      prisma.activity.update({
        where: {
          id: activityId,
        },
        data: {
          trekIds: {
            push: trekId,
          },
        },
      }),
    ),
  );
};


export const findLocationById = async (
  locationId: string,
) => {
  return prisma.location.findUnique({
    where: {
      id: locationId,
    },
  });
};

/**
 * With replaceRoutes, the old routes are deleted and the new ones (nested in
 * data) created in one transaction, so a failure keeps the old routes.
 */
export const updateMasterTrekRepo = async (
  trekId: string,
  data: any,
  { replaceRoutes }: { replaceRoutes: boolean },
) => {
  return prisma.$transaction(
    async (tx) => {
      if (replaceRoutes) {
        await tx.trekRoute.deleteMany({
          where: {
            masterTrekId: trekId,
          },
        });
      }

      return tx.masterTrek.update({
        where: {
          id: trekId,
        },
        data,
      });
    },
    // Long itineraries are many writes; the 5 s default is tight on a remote DB.
    { timeout: 20_000 },
  );
};

export const getCompleteMasterTrek = async (
  trekId: string,
) => {
  return prisma.masterTrek.findUnique({
    where: {
      id: trekId,
    },

    include: {
      location : true,
      createdBy: {
        select: {
          id: true,
          name: true,
          avatarUrl: true,
        },
      },
      activities: true,

      routes: {
        include: {
          itineraryDays: {
            include: {
              activities: true,
            },
          },
        },
      },
      faqs: {
        orderBy: {
          order: "asc",
        },
      },
       packages: true,
    },
  });
};


export const getMasterTrekByIdAdmin = async (
  trekId: string,
) => {
  return prisma.masterTrek.findUnique({
    where: {
      id: trekId,
    },

    include: {
      location:true,
      createdBy: {
        select: {
          id: true,
          name: true,
          avatarUrl: true,
        },
      },
      activities: true,

      routes: {
        include: {
          itineraryDays: {
            include: {
              activities: true,
            },
          },
        },
      },
      faqs: {
        orderBy: {
          order: "asc",
        },
      },

      packages: true,
    },
  });
};


export const deleteMasterTrekById= async (
  trekId: string,
) => {
  return prisma.masterTrek.delete({
    where: {
      id: trekId,
    },
  });
};

const trekSearch = (search?: string) =>
  search ? { OR: [{ name: textMatch(search) }, { slug: textMatch(search) }] } : {};

/** Trek counts per status for the same search, ignoring any status filter. */
export const countMasterTreksByStatus = async (search?: string) => {
  const groups = await prisma.masterTrek.groupBy({
    by: ["status"],
    where: trekSearch(search),
    _count: { _all: true },
  });

  return Object.fromEntries(
    groups.map((group) => [group.status, group._count._all]),
  ) as Partial<Record<TrekStatus, number>>;
};

export const getAllMasterTreksAdmin = async (
  limit: number,
  cursor?: string,
  search?: string,
  status?: TrekStatus,
): Promise<MasterTrekListItemResponse[]> => {
  return prisma.masterTrek.findMany({
    where: { ...trekSearch(search), ...(status && { status }) },
    take: limit + 1,

    ...(cursor && {
      cursor: {
        id: cursor,
      },
      skip: 1,
    }),

    include: {
      location: true,
    },

    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });
};

export const getAllMasterTreksVendor = async (
  limit: number,
  cursor?: string,
  search?: string,
): Promise<MasterTrekVendorListItemResponse[]> => {
  return prisma.masterTrek.findMany({
    where: { status: "ACTIVE", ...(search && { OR: [{ name: textMatch(search) }, { slug: textMatch(search) }] }) },
    take: limit + 1,

    ...(cursor && {
      cursor: {
        id: cursor,
      },
      skip: 1,
    }),

    include: {
      location: true,
    },

    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });
};

export const getMasterTrekByIdVendor = async (
  trekId: string,
): Promise<MasterTrekVendorResponse | null> => {
  return prisma.masterTrek.findUnique({
    where: {
      id: trekId,
    },

    include: {
      location: true,

      createdBy: {
        select: {
          id: true,
          name: true,
          avatarUrl: true,
        },
      },

      activities: true,

      routes: {
        include: {
          itineraryDays: {
            include: {
              activities: true,
            },
          },
        },
      },

      faqs: {
        orderBy: {
          order: "asc",
        },
      },
    },
  });
};

export const getAllMasterTreksUser = async (
  limit: number,
  cursor?: string,
  search?: string,
) => {
  const now = new Date();

  return prisma.masterTrek.findMany({
    where: { status: "ACTIVE", ...(search && { OR: [{ name: textMatch(search) }, { slug: textMatch(search) }] }) },
    take: limit + 1,

    ...(cursor && {
      cursor: {
        id: cursor,
      },
      skip: 1,
    }),

    include: {
      location: true,
      packages: {
        where: {
          visibility: "PUBLIC",
          status: "PUBLISHED",
        },
        include: {
          schedules: {
            where: {
              status: "OPEN",
              availableSeats: {
                gt: 0,
              },
              startDate: {
                gte: now,
              },
            },
            orderBy: {
              startDate: "asc",
            },
          },
        },
      },
    },

    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });
};

export const getMasterTrekBySlugUser = async (
  slug: string,
) => {
  const now = new Date();

  return prisma.masterTrek.findUnique({
    where: {
      slug,
    },

    include: {
      location: true,
      activities: true,

      routes: {
        include: {
          itineraryDays: {
            include: {
              activities: true,
            },
          },
        },
      },

      faqs: {
        orderBy: {
          order: "asc",
        },
      },

      packages: {
        where: {
          visibility: "PUBLIC",
          status: "PUBLISHED",
        },
        select: {
          schedules: {
            where: {
              status: "OPEN",
              availableSeats: {
                gt: 0,
              },
              startDate: {
                gte: now,
              },
            },
            select: { price: true, adultPrice: true, childPrice: true, currency: true },
            orderBy: {
              startDate: "asc",
            },
          },
        },
      },
    },
  });
};

export const getMasterTrekByIdUser = async (
  trekId: string,
) => {
  const now = new Date();

  return prisma.masterTrek.findUnique({
    where: {
      id: trekId,
    },

    include: {
      location: true,
      activities: true,

      routes: {
        include: {
          itineraryDays: {
            include: {
              activities: true,
            },
          },
        },
      },

      faqs: {
        orderBy: {
          order: "asc",
        },
      },

      packages: {
        where: {
          visibility: "PUBLIC",
          status: "PUBLISHED",
        },
        include: {
          schedules: {
            where: {
              status: "OPEN",
              availableSeats: {
                gt: 0,
              },
              startDate: {
                gte: now,
              },
            },
            orderBy: {
              startDate: "asc",
            },
          },
        },
      },
    },
  });
};




