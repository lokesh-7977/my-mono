/**
 * A vendor with an experience role, or a lower trek role, asks for a (higher)
 * trek role with its certificates; staff approve or reject it. Approval adds
 * the role next to the onboarding role (trek-access-checklist.md §3).
 */
import type { z } from "zod";
import { notifyStaff, sendNotice } from "../lib/email.service.js";
import {
  approveTrekRoleRequest,
  createTrekRoleRequest,
  findOwnTrekRoleRequests,
  findTrekRoleProfile,
  findTrekRoleRequest,
  findTrekRoleRequests,
  rejectTrekRoleRequest,
} from "../repositories/trek-role.repository.js";
import { bestEffort } from "../utils/best-effort.js";
import { CustomError } from "../utils/custom-error.js";
import { missingRequiredDocuments } from "../utils/onboarding-documents.js";
import { DIFFICULTY_RANK, teamMaxDifficulty, trekMaxDifficulty, vendorRoles } from "../utils/vendor-capability.js";
import type { CreateTrekRoleRequestSchema } from "../validators/trek-role.validator.js";
import { toCertificationData } from "./onboarding.service.js";
import { syncTeamRecovery } from "./team-recovery.service.js";

export const requestTrekRoleService = async (
  userId: string,
  { requestedRole, documents }: z.infer<typeof CreateTrekRoleRequestSchema>,
) => {
  const profile = await findTrekRoleProfile(userId);

  if (!profile || profile.verificationStatus !== "APPROVED") {
    throw new CustomError("Only approved vendors can ask for a trek role", 403);
  }

  const current = teamMaxDifficulty(vendorRoles(profile));
  const asked = trekMaxDifficulty(requestedRole)!;

  if (current && DIFFICULTY_RANK[asked] <= DIFFICULTY_RANK[current.maxDifficulty]) {
    throw new CustomError("Your current role already covers these treks", 409);
  }

  const missing = missingRequiredDocuments(requestedRole, [...profile.documents, ...documents]);
  if (missing.length) {
    throw new CustomError(`Upload the required documents: ${missing.join(", ")}`, 400);
  }

  const stored = await Promise.all(documents.map(async (document) => {
    const fields = await toCertificationData(userId, document);
    return {
      ...fields,
      title: document.title,
      issuingOrganization: document.issuingOrganization,
      certificateUrl: fields.certificateUrl!,
    };
  }));
  const request = await createTrekRoleRequest(userId, requestedRole, stored);

  await bestEffort("Trek role request email failed", () => notifyStaff("A vendor asks for a trek role", [
    `Requested role: ${requestedRole}`,
    `Request: ${request.id}`,
  ]));

  return request;
};

export const getOwnTrekRoleRequestsService = findOwnTrekRoleRequests;
export const getTrekRoleRequestsService = findTrekRoleRequests;

const requireRequest = async (id: string) => {
  const request = await findTrekRoleRequest(id);
  if (!request) throw new CustomError("Trek role request not found", 404);
  return request;
};

export const approveTrekRoleRequestService = async (reviewerId: string, id: string) => {
  const request = await requireRequest(id);
  const approved = await approveTrekRoleRequest(id, reviewerId);

  if (!approved) {
    throw new CustomError("This request was already decided", 409);
  }

  // The new role may be what a team needed to keep its booked departures.
  for (const teamId of approved.teamIds) {
    await bestEffort("Team recovery check failed", () => syncTeamRecovery(teamId));
  }
  await bestEffort("Trek role approval email failed", () => sendNotice(request.user.email, "Your trek role was approved", [
    "You can now create packages for the treks this role covers. Your earlier role stays on your profile.",
  ]));

  return { id, status: "APPROVED" as const, trekRole: request.requestedRole };
};

export const rejectTrekRoleRequestService = async (
  reviewerId: string,
  id: string,
  { rejectionReason }: { rejectionReason: string },
) => {
  const request = await requireRequest(id);

  if (!(await rejectTrekRoleRequest(id, reviewerId, rejectionReason))) {
    throw new CustomError("This request was already decided", 409);
  }

  await bestEffort("Trek role rejection email failed", () => sendNotice(request.user.email, "Your trek role request was declined", [
    `Reason: ${rejectionReason}`,
    "Your current role is unchanged. You can send a new request.",
  ]));

  return { id, status: "REJECTED" as const };
};
