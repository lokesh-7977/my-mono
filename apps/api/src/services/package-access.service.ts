import { findById as findUserById } from "../repositories/auth.repository.js";
import { findTeamMember } from "../repositories/team.repository.js";
import { CustomError } from "../utils/custom-error.js";

type PackageOwnership = { createdByUserId: string; teamId: string | null };

/**
 * Who may change a package (team-accounts-checklist.md §1,
 * trek-access-checklist.md §2):
 * - a team package: every ACTIVE member of its team (not only the creator);
 * - a personal package: its creator only;
 * - staff (ADMIN): any package.
 */
export const canEditPackage = async (
  userId: string,
  pkg: PackageOwnership,
): Promise<boolean> => {
  if (pkg.teamId) {
    const member = await findTeamMember(pkg.teamId, userId);

    if (member?.status === "ACTIVE") {
      return true;
    }
  } else if (pkg.createdByUserId === userId) {
    return true;
  }

  return (await findUserById(userId))?.role === "ADMIN";
};

/** Throws 403 with `message` unless the caller may change the package. */
export const assertCanEditPackage = async (
  userId: string,
  pkg: PackageOwnership,
  message = "You are not authorized to update this package",
): Promise<void> => {
  if (!(await canEditPackage(userId, pkg))) {
    throw new CustomError(message, 403);
  }
};
