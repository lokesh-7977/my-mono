/**
 * Trekkers who booked before their team lost its qualified guide
 * (team-accounts-checklist.md §6). Each booked departure gets a deadline; a
 * team that qualifies again in time keeps its bookings, otherwise
 * cancelUnrecoveredDepartures cancels and refunds them.
 */
import { notifyStaff, sendNotice } from "../lib/email.service.js";
import {
  clearRecoveryDeadline,
  findBookedTeamDepartures,
  setRecoveryDeadline,
  type BookedTeamDeparture,
} from "../repositories/team-recovery.repository.js";
import { bestEffort } from "../utils/best-effort.js";
import { envNumber } from "../utils/env-number.js";
import { logger } from "../utils/logger.js";
import { bookingEligibilityFor } from "./team-booking-eligibility.service.js";

const HOUR_MS = 60 * 60 * 1000;

/**
 * TEAM_RECOVERY_DAYS from now (7), but at least TEAM_RECOVERY_BUFFER_HOURS (24)
 * before the start, so trekkers hear in time. Closer than that, the team gets
 * half of what is left: never past the start.
 */
export const recoveryDeadlineFor = (startDate: Date, now = new Date()): Date => {
  const start = startDate.getTime();
  const normal = now.getTime() + (envNumber("TEAM_RECOVERY_DAYS", 7) || 7) * 24 * HOUR_MS;
  const latest = Math.max(
    start - envNumber("TEAM_RECOVERY_BUFFER_HOURS", 24) * HOUR_MS,
    now.getTime() + (start - now.getTime()) / 2,
  );

  return new Date(Math.min(normal, latest, start - 1));
};

const withEligibility = async (departures: BookedTeamDeparture[]) => {
  // Without a difficulty there is no level to fall short of: a data fault must not cancel a trek.
  const rated = departures.filter(({ difficulty }) => difficulty);
  const eligibilities = await bookingEligibilityFor(rated);

  return rated.map((departure) => ({ ...departure, ...eligibilities.get(departure.id)! }));
};

const describe = ({ title, startDate, recoveryDeadline }: BookedTeamDeparture) =>
  `${title}, ${startDate.toISOString().slice(0, 10)}: find a qualified guide by ${recoveryDeadline!.toISOString().slice(0, 16).replace("T", " ")} UTC.`;

/**
 * Starts the time for booked departures the team can no longer lead and clears
 * it for those it can lead again. Without a team id, checks every team, which
 * also catches a lost approval or a deactivated account.
 */
export const syncTeamRecovery = async (teamId?: string): Promise<void> => {
  const now = new Date();
  const started = new Map<string, Array<BookedTeamDeparture & { bookingBlockReason: string | null }>>();

  for (const departure of await withEligibility(await findBookedTeamDepartures(teamId))) {
    if (departure.takingBookings) {
      if (departure.recoveryDeadline && (await clearRecoveryDeadline(departure.id))) {
        logger.info({ scheduleId: departure.id }, "Team qualifies again; departure stands");
      }
      continue;
    }

    if (departure.recoveryDeadline) continue;

    const recoveryDeadline = recoveryDeadlineFor(departure.startDate, now);
    if (await setRecoveryDeadline(departure.id, recoveryDeadline)) {
      started.set(departure.teamId, [...(started.get(departure.teamId) ?? []), { ...departure, recoveryDeadline }]);
    }
  }

  for (const departures of started.values()) {
    const { teamName, ownerEmail, bookingBlockReason } = departures[0]!;
    const lines = [
      `${teamName} no longer has a guide qualified for treks that people have already booked. ${bookingBlockReason}.`,
      ...departures.map(describe),
      "If the team qualifies again in time, the bookings stand. If not, these departures are cancelled and every trekker is refunded in full.",
    ];
    await bestEffort("Team recovery email failed", () => sendNotice(ownerEmail, `Action needed: ${teamName} needs a qualified guide`, lines));
    await bestEffort("Team recovery staff email failed", () => notifyStaff(`${teamName} is under-qualified for booked treks`, lines));
  }
};

/** Departures whose time ran out while the team, checked again now, still falls short. */
export const findUnrecoveredDepartures = async (): Promise<BookedTeamDeparture[]> => {
  const now = new Date();
  const expired = (await findBookedTeamDepartures()).filter(({ recoveryDeadline }) => recoveryDeadline && recoveryDeadline <= now);

  return (await withEligibility(expired)).filter(({ takingBookings }) => !takingBookings);
};
