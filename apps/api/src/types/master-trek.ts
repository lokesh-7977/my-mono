import {CreateMasterTrekSchema,UpdateMasterTrekSchema} from "../validators/master-trek.validator.js";
import {Prisma} from "@mono/database";
import type { Package, PackageSchedule } from "@mono/database";
import z from "zod";

export type CreateMasterTrekRequest = z.infer<
  typeof CreateMasterTrekSchema
>;

export const masterTrekAdminInclude = {
  location: { omit: { geoPoint: true } },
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
} satisfies Prisma.MasterTrekInclude;

export type UpdateMasterTrekRequest = z.infer<
  typeof UpdateMasterTrekSchema
>;

export type MasterTrekByIdResponse =
  Prisma.MasterTrekGetPayload<{
    include: typeof masterTrekAdminInclude;
  }>;

export type MasterTrekListItemResponse =
  Prisma.MasterTrekGetPayload<{
    include: {
      location: { omit: { geoPoint: true } };
    };
  }>;

/** Trek counts per status, for the same search. */
export type TrekStatusCounts = Record<"DRAFT" | "ACTIVE" | "INACTIVE" | "ARCHIVED", number>;

export type GetAllMasterTreksResponse = {
  treks: MasterTrekListItemResponse[];
  nextCursor: string | null;
  hasNextPage: boolean;
  counts: TrekStatusCounts;
};

export type MasterTrekVendorListItemResponse =
  Prisma.MasterTrekGetPayload<{
    include: {
      location: { omit: { geoPoint: true } };
    };
  }>;

export type GetAllMasterTreksVendorResponse = {
  treks: MasterTrekVendorListItemResponse[];
  nextCursor: string | null;
  hasNextPage: boolean;
  /**
   * "Active" = ACTIVE (a vendor can build a package on it; the only status
   * listed here). "Inactive" = INACTIVE (paused by staff). DRAFT and ARCHIVED
   * treks are never shown to vendors and are not counted.
   */
  counts: { active: number; inactive: number };
};

export type MasterTrekVendorResponse =
  Prisma.MasterTrekGetPayload<{
    include: {
      location: { omit: { geoPoint: true } };
      createdBy: {
        select: {
          id: true;
          name: true;
          avatarUrl: true;
        };
      };
      activities: true;
      faqs: {
        orderBy: {
          order: "asc";
        };
      };
      routes: {
        include: {
          itineraryDays: {
            include: {
              activities: true;
            };
          };
        };
      };
    };
  }>;

/** A schedule as utils/prisma.ts returns it: rupees, without the stored paise. */
type ScheduleInRupees = Omit<
  PackageSchedule,
  "pricePaise" | "adultPricePaise" | "childPricePaise"
> & {
  price: number | null;
  adultPrice: number | null;
  childPrice: number | null;
};

type PackageWithSchedules = Package & { schedules: ScheduleInRupees[] };

export type MasterTrekUserListItemResponse =
  Prisma.MasterTrekGetPayload<{
    include: {
      location: { omit: { geoPoint: true } };
    };
  }> & {
    packages: PackageWithSchedules[];
    startingPrice: number | null;
    currency: string | null;
  };

export type GetAllMasterTreksUserResponse = {
  treks: MasterTrekUserListItemResponse[];
  nextCursor: string | null;
  hasNextPage: boolean;
};

export type MasterTrekUserResponse =
  Prisma.MasterTrekGetPayload<{
    include: {
      location: { omit: { geoPoint: true } };
      activities: true;
      faqs: {
        orderBy: {
          order: "asc";
        };
      };
      routes: {
        include: {
          itineraryDays: {
            include: {
              activities: true;
            };
          };
        };
      };
    };
  }> & {
    packages: PackageWithSchedules[];
    startingPrice: number | null;
    currency: string | null;
  };

