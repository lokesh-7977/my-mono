import type { Difficulty } from "@mono/database";
import { prisma } from "../utils/prisma.js";

export type BookedTeamDeparture = {
  id: string;
  packageId: string;
  startDate: Date;
  recoveryDeadline: Date | null;
  confirmedBookings: number;
  teamId: string;
  teamName: string;
  ownerEmail: string;
  title: string;
  /** The master trek's. */
  difficulty: Difficulty | null;
};

/** Upcoming team departures that trekkers hold a place on, or whose recovery time is running. */
export const findBookedTeamDepartures = async (teamId?: string): Promise<BookedTeamDeparture[]> => {
  const schedules = await prisma.packageSchedule.findMany({
    where: {
      status: { notIn: ["CANCELLED", "COMPLETED"] },
      startDate: { gt: new Date() },
      package: { team: { is: teamId ? { id: teamId } : {} } },
      OR: [
        { bookings: { some: { status: "CONFIRMED" } } },
        // Compared with a date, not null: MongoDB may have no such field at all.
        { recoveryDeadline: { gt: new Date(0) } },
      ],
    },
    orderBy: { startDate: "asc" },
    select: {
      id: true,
      packageId: true,
      startDate: true,
      recoveryDeadline: true,
      _count: { select: { bookings: { where: { status: "CONFIRMED" } } } },
      package: {
        select: {
          title: true,
          masterTrek: { select: { name: true, difficulty: true } },
          team: { select: { id: true, name: true, createdBy: { select: { email: true } }, members: { where: { role: "OWNER", status: "ACTIVE" }, select: { user: { select: { email: true } } }, take: 1 } } },
        },
      },
    },
  });

  return schedules.flatMap(({ _count, package: { team, title, masterTrek }, ...departure }) => team ? [{
    ...departure,
    confirmedBookings: _count.bookings,
    teamId: team.id,
    teamName: team.name,
    ownerEmail: team.members[0]?.user.email ?? team.createdBy.email,
    title: title ?? masterTrek.name,
    difficulty: masterTrek.difficulty,
  }] : []);
};

/** False when another worker set it first. */
export const setRecoveryDeadline = async (scheduleId: string, deadline: Date): Promise<boolean> => {
  const { count } = await prisma.packageSchedule.updateMany({
    where: {
      id: scheduleId,
      status: { notIn: ["CANCELLED", "COMPLETED"] },
      OR: [{ recoveryDeadline: null }, { recoveryDeadline: { isSet: false } }],
    },
    data: { recoveryDeadline: deadline },
  });

  return count === 1;
};

export const clearRecoveryDeadline = async (scheduleId: string): Promise<boolean> => {
  const { count } = await prisma.packageSchedule.updateMany({
    where: { id: scheduleId, recoveryDeadline: { gt: new Date(0) } },
    data: { recoveryDeadline: null },
  });

  return count === 1;
};
