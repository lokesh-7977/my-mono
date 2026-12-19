import type { Difficulty } from "@mono/database";
import { prisma } from "../utils/prisma.js";
import { findTeamsMemberRoles } from "../repositories/team.repository.js";
import { reaches, teamMaxDifficulty } from "../utils/vendor-capability.js";
import { CustomError } from "../utils/custom-error.js";

/**
 * A team takes bookings for a trek only while its current members reach the
 * trek's difficulty (team-accounts-checklist.md §6). Always computed, never
 * stored, so bookings reopen by themselves when a qualified member joins.
 */
export type BookingEligibility = { takingBookings: boolean; bookingBlockReason: string | null };

const OPEN: BookingEligibility = { takingBookings: true, bookingBlockReason: null };

const requiredRole = (difficulty: Difficulty | null) =>
  difficulty === "EASY" ? "Local Trail Guide" : difficulty === "MODERATE" ? "Trek Leader" : "Mountaineer";

/** Eligibility per package id. `difficulty` is the master trek's; each team is read once. */
export const bookingEligibilityFor = async (
  packages: Array<{ id: string; teamId?: string | null; difficulty?: Difficulty | null }>,
): Promise<Map<string, BookingEligibility>> => {
  const teamIds = [...new Set(packages.flatMap(({ teamId }) => (teamId ? [teamId] : [])))];
  const roles = teamIds.length ? await findTeamsMemberRoles(teamIds) : null;

  return new Map(packages.map(({ id, teamId, difficulty = null }) => {
    if (!teamId) return [id, OPEN];

    const level = teamMaxDifficulty(roles!.get(teamId) ?? []);
    return [id, difficulty && level && reaches(level.maxDifficulty, difficulty)
      ? OPEN
      : { takingBookings: false, bookingBlockReason: `Needs an approved ${requiredRole(difficulty)}` }];
  }));
};

export const teamBookingEligibility = async (
  teamId: string | null | undefined,
  difficulty: Difficulty | null | undefined,
): Promise<BookingEligibility> =>
  (await bookingEligibilityFor([{ id: "", teamId, difficulty }])).get("")!;

export const assertTeamBookingEligibility = async (pkg: { teamId: string | null; masterTrek: { difficulty: Difficulty | null } }) => {
  const { takingBookings, bookingBlockReason } = await teamBookingEligibility(pkg.teamId, pkg.masterTrek?.difficulty);
  if (!takingBookings) throw new CustomError(bookingBlockReason!, 409);
};

export const assertPackageTakingBookings = async (packageId: string) => {
  const pkg = await prisma.package.findUnique({ where: { id: packageId }, select: { teamId: true, masterTrek: { select: { difficulty: true } } } });
  if (!pkg) throw new CustomError("Package not found", 404);
  await assertTeamBookingEligibility(pkg);
};
