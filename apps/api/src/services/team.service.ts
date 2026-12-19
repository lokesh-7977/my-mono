import { findActiveTeamId, findTeamOwnerContact, membershipImpact, saveActiveTeamId } from "../repositories/team.repository.js";
import { resolveImageField } from "./media-ownership.service.js";
import { type TableQuery } from "../utils/table-page.js";
import { notifyStaff, sendNotice, sendVendorOnboardingInvitationEmail } from "../lib/email.service.js";
import { findLocationByIdRepo } from "../repositories/location.repository.js";
import { findVendorProfileByUserId } from "../repositories/onboarding.repository.js";
import { resolveLocationAncestors } from "./location.service.js";
import { namesFromChain } from "./onboarding.service.js";
import { bestEffort } from "../utils/best-effort.js";
import { syncTeamRecovery } from "./team-recovery.service.js";
import { bookingEligibilityFor } from "./team-booking-eligibility.service.js";
import { teamMaxDifficulty, vendorRoles } from "../utils/vendor-capability.js";

import { acceptTeamInvitation, createOnboardingTeamInvitation, createTeam, createTeamInvitation, findApprovedVendorById, findPendingTeamInvitation, findPendingTeamInvitationByEmail, findTeamById, findTeamInvitationById, findTeamMember, findTeamPublicProfileById, findUserByEmail, findMyTeams, endTeamMembership, transferTeamOwnership, getActiveTeamMembers, getMyPendingTeamInvitations, getTeamBookingsData, getTeamDashboardData, getTeamDetailsById, rejectTeamInvitation, searchApprovedVendors, updateTeam } from "../repositories/team.repository.js";
import type { CreateTeamInput, CreateTeamResponse, GetReviewsResponse, InviteTeamVendorInput, InviteVendorOnboardingInput, MyTeamInvitation, ReviewPaginationQuery, TeamBookingsQuery, TeamBookingsResponse, TeamDashboardResponse, TeamDetailsResponse, TeamInvitationActionResponse, MyTeam, TeamMembershipChange, TeamMembershipEnded, TeamInvitationResponse, TeamMemberResponse, TeamPublicProfileResponse, TeamVendorSearchResult, UpdateTeamInput, UpdateTeamResponse, VendorOnboardingInvitationResponse } from "../types/index.js";
import { CustomError } from "../utils/custom-error.js";
import { toRupees } from "../utils/money.js";
import { logger } from "../utils/logger.js";

async function teamLogo(userId: string, data: { logoUrl?: string; logoMediaId?: string }, current?: string | null) {
  if (data.logoUrl && data.logoMediaId) throw new CustomError("Send logoUrl or logoMediaId", 400);
  const urls = await resolveImageField(userId, { urls: data.logoUrl ? [data.logoUrl] : undefined, mediaIds: data.logoMediaId ? [data.logoMediaId] : undefined }, "ICON", [current]);
  return urls?.[0];
}

export const createTeamService = async (
  userId: string,
  data: CreateTeamInput,
): Promise<CreateTeamResponse> => {
  const vendorProfile = await findVendorProfileByUserId(userId);

  if (!vendorProfile) {
    throw new CustomError(
      "Vendor profile not found",
      404,
    );
  }

  if (vendorProfile.verificationStatus !== "APPROVED") {
    throw new CustomError(
      "Only approved vendors can create a team",
      403,
    );
  }

  let location = {};

  if (data.locationId !== undefined) {
    const chain = await resolveLocationAncestors(data.locationId);

    if (chain.length === 0) {
      throw new CustomError("Location not found", 404);
    }

    location = { locationId: data.locationId, ...namesFromChain(chain) };
  }

  const logoUrl = await teamLogo(userId, data);
  const { logoMediaId, ...fields } = data;
  return createTeam({ ...fields, ...(logoUrl && { logoUrl }), ...location }, userId);
};


export const searchTeamVendorsService = async (
  query: TableQuery,
): Promise<TeamVendorSearchResult[]> => {
  const vendors = await searchApprovedVendors(
    query,
  );

  return vendors.map((vendor) => ({
    id: vendor.id,
    name: vendor.name,
    email: vendor.email,
    avatarUrl: vendor.avatarUrl,

    city: vendor.city,
    state: vendor.state,

    vendorType: vendor.vendorProfile?.vendorType ?? null,
    trekRole: vendor.vendorProfile?.trekRole ?? null,
    experienceYears:
      vendor.vendorProfile?.experienceYears ?? null,
  }));
};


export const inviteTeamVendorService = async (
  userId: string,
  teamId: string,
  data: InviteTeamVendorInput,
): Promise<TeamInvitationResponse> => {
  const team = await findTeamById(teamId);

  if (!team) {
    throw new CustomError(
      "Team not found",
      404,
    );
  }

  
  const ownerMembership = await findTeamMember(
    teamId,
    userId,
  );

  if (
    !ownerMembership ||
    ownerMembership.role !== "OWNER" ||
    ownerMembership.status !== "ACTIVE"
  ) {
    throw new CustomError(
      "Only the team owner can invite members",
      403,
    );
  }

  if (data.invitedUserId === userId) {
    throw new CustomError(
      "You cannot invite yourself",
      400,
    );
  }

  const vendor = await findApprovedVendorById(
    data.invitedUserId,
  );

  if (!vendor) {
    throw new CustomError(
      "Approved vendor not found",
      404,
    );
  }

  const existingMember = await findTeamMember(
    teamId,
    vendor.id,
  );

  if (
    existingMember &&
    existingMember.status === "ACTIVE"
  ) {
    throw new CustomError(
      "Vendor is already a team member",
      400,
    );
  }

  const pendingInvitation =
    await findPendingTeamInvitation(
      teamId,
      vendor.id,
    );

  if (pendingInvitation) {
    throw new CustomError(
      "Invitation already sent to this vendor",
      409,
    );
  }

  return createTeamInvitation(
    teamId,
    vendor.id,
    vendor.email,
    userId,
  );
};


export const inviteVendorOnboardingService = async (
  userId: string,
  teamId: string,
  data: InviteVendorOnboardingInput,
): Promise<VendorOnboardingInvitationResponse> => {
  const email = data.email.trim().toLowerCase();

  const team = await findTeamById(teamId);

  if (!team) {
    throw new CustomError(
      "Team not found",
      404,
    );
  }

  const ownerMembership = await findTeamMember(
    teamId,
    userId,
  );

  if (
    !ownerMembership ||
    ownerMembership.role !== "OWNER" ||
    ownerMembership.status !== "ACTIVE"
  ) {
    throw new CustomError(
      "Only the team owner can send onboarding invitations",
      403,
    );
  }

  const existingUser = await findUserByEmail(email);

  if (
    existingUser?.role === "VENDOR" &&
    existingUser.vendorProfile?.verificationStatus === "APPROVED"
  ) {
    throw new CustomError(
      "This user is already an approved vendor. Invite them through vendor search",
      409,
    );
  }

  const existingInvitation =
    await findPendingTeamInvitationByEmail(
      teamId,
      email,
    );

  if (existingInvitation) {
    throw new CustomError(
      "Onboarding invitation already sent to this email",
      409,
    );
  }

  const invitation =
    await createOnboardingTeamInvitation(
      teamId,
      email,
      userId,
      existingUser?.id,
    );

  await sendVendorOnboardingInvitationEmail(
    email,
    team.name,
    invitation.id,
  );

  return invitation;
};


export const getMyTeamInvitationsService = async (
  userId: string,
  query: TableQuery,
): Promise<MyTeamInvitation[]> => {
  return getMyPendingTeamInvitations(userId, query);
};

export const acceptTeamInvitationService = async (
  userId: string,
  invitationId: string,
): Promise<TeamInvitationActionResponse> => {
  const invitation =
    await findTeamInvitationById(invitationId);

  if (!invitation) {
    throw new CustomError(
      "Team invitation not found",
      404,
    );
  }

  if (invitation.invitedUserId !== userId) {
    throw new CustomError(
      "You are not authorized to accept this invitation",
      403,
    );
  }

  if (invitation.status !== "PENDING") {
    throw new CustomError(
      "Only pending invitations can be accepted",
      409,
    );
  }

  if (
    invitation.expiresAt &&
    invitation.expiresAt < new Date()
  ) {
    throw new CustomError(
      "Team invitation has expired",
      400,
    );
  }

  const existingMember =
    await findTeamMember(
      invitation.teamId,
      userId,
    );

  if (
    existingMember &&
    existingMember.status === "ACTIVE"
  ) {
    throw new CustomError(
      "You are already a member of this team",
      409,
    );
  }

  const accepted = await acceptTeamInvitation(
    invitationId,
    invitation.teamId,
    userId,
  );
  // A qualified guide may have joined in time to save booked departures.
  await bestEffort("Team recovery check failed", () => syncTeamRecovery(invitation.teamId));

  return accepted;
};


export const rejectTeamInvitationService = async (
  userId: string,
  invitationId: string,
): Promise<TeamInvitationActionResponse> => {
  const invitation =
    await findTeamInvitationById(invitationId);

  if (!invitation) {
    throw new CustomError(
      "Team invitation not found",
      404,
    );
  }

  if (invitation.invitedUserId !== userId) {
    throw new CustomError(
      "You are not authorized to reject this invitation",
      403,
    );
  }

  if (invitation.status !== "PENDING") {
    throw new CustomError(
      "Only pending invitations can be rejected",
      409,
    );
  }

  return rejectTeamInvitation(invitationId);
};

export const getTeamMembersService = async (
  teamId: string,
  query: TableQuery,
): Promise<TeamMemberResponse[]> => {
  const team = await findTeamById(teamId);

  if (!team) {
    throw new CustomError(
      "Team not found",
      404,
    );
  }

  return getActiveTeamMembers(teamId, query);
};

export const getTeamDetailsService = async (
  teamId: string,
): Promise<TeamDetailsResponse> => {
  const team =
    await getTeamDetailsById(teamId);

  if (!team) {
    
    throw new CustomError(
      "Team not found",
      404,
    );
  }

  return team;
};

export const updateTeamService = async (
  userId: string,
  teamId: string,
  data: UpdateTeamInput,
): Promise<UpdateTeamResponse> => {
  const team = await findTeamById(teamId);

  if (!team) {
    throw new CustomError(
      "Team not found",
      404,
    );
  }

  const membership =
    await findTeamMember(teamId, userId);

  if (
    !membership ||
    membership.role !== "OWNER" ||
    membership.status !== "ACTIVE"
  ) {
    throw new CustomError(
      "Only the team owner can update the team",
      403,
    );
  }

  if (
    data.locationId !== undefined &&
    !(await findLocationByIdRepo(data.locationId))
  ) {
    throw new CustomError("Location not found", 404);
  }

  const logoUrl = await teamLogo(userId, data, team.logoUrl);
  const { logoMediaId, ...fields } = data;
  return updateTeam(teamId, { ...fields, ...(logoUrl && { logoUrl }) });
};


export const getTeamPublicProfileService = async (
  teamId: string,
): Promise<TeamPublicProfileResponse> => {
  const team =
    await findTeamPublicProfileById(
      teamId,
    );

  if (!team) {
    throw new CustomError(
      "Team not found",
      404,
    );
  }

  const eligibilities = await bookingEligibilityFor(
    team.packages.map(({ id, masterTrek }) => ({ id, teamId, difficulty: masterTrek.difficulty })),
  );

  return {
    ...team,
    packages: team.packages.map(({ masterTrek: _masterTrek, ...pkg }) => ({ ...pkg, ...eligibilities.get(pkg.id)! })),
  };
};

export const getTeamDashboardService = async (
  userId: string,
  teamId: string,
): Promise<TeamDashboardResponse> => {


  
  const member =
    await findTeamMember(
      teamId,
      userId,
    );

  if (
    !member ||
    member.status !== "ACTIVE"
  ) {
    throw new CustomError(
      "You are not authorized to access this team",
      403,
    );
  }

  const now = new Date();

  const data =
    await getTeamDashboardData(
      teamId,
      now,
    );

  const totalEarningsPaise =
    data.successfulPayments.reduce(
      (total, payment) =>
        total + payment.amountPaise,
      0,
    );

  const totalTrekkers =
    data.confirmedBookingParticipants.reduce(
      (total, booking) =>
        total +
        booking.adultCount +
        booking.childCount,
      0,
    );

  // Last 6 months including current month
  const monthlyPaise: {
    period: string;
    paise: number;
  }[] = [];

  for (let i = 5; i >= 0; i--) {
    const date = new Date(
      now.getFullYear(),
      now.getMonth() - i,
      1,
    );

    const year = date.getFullYear();

    const month = String(
      date.getMonth() + 1,
    ).padStart(2, "0");

    monthlyPaise.push({
      period: `${year}-${month}`,
      paise: 0,
    });
  }

  for (const payment of
    data.successfulPayments) {
    if (!payment.paidAt) continue;

    const year =
      payment.paidAt.getFullYear();

    const month = String(
      payment.paidAt.getMonth() + 1,
    ).padStart(2, "0");

    const period = `${year}-${month}`;

    const item =
      monthlyPaise.find(
        (entry) =>
          entry.period === period,
      );

    if (item) {
      item.paise += payment.amountPaise;
    }
  }

  return {
    stats: {
      totalEarnings: toRupees(totalEarningsPaise),

      activeTreks:
        data.activeTreksCount,

      pendingBookings:
        data.pendingBookingsCount,

      totalTrekkers,
    },

    revenueTrend: monthlyPaise.map(({ period, paise }) => ({
      period,
      revenue: toRupees(paise),
    })),

    pendingBookings:
      data.pendingBookings,

    activeTreks:
      data.activeTreks,
  };
};

export const getTeamBookingsService = async (
  userId: string,
  teamId: string,
  query: TeamBookingsQuery,
): Promise<TeamBookingsResponse> => {
  const member =
    await findTeamMember(
      teamId,
      userId,
    );

  if (
    !member ||
    member.status !== "ACTIVE"
  ) {
    throw new CustomError(
      "You are not authorized to access this team",
      403,
    );
  }

  const data =
    await getTeamBookingsData(
      teamId,
      query,
      new Date(),
    );

  const hasNextPage =
    data.bookings.length >
    query.limit;

  const bookings =
    hasNextPage
      ? data.bookings.slice(
          0,
          query.limit,
        )
      : data.bookings;

  const nextCursor = hasNextPage ? bookings[bookings.length - 1]!.bookingId : null;

  return {
    ...data,

    bookings,

    nextCursor,

    hasNextPage,
  };
};




/**
 * GET /api/team/mine: the caller's teams for the account switcher
 * (team-accounts-checklist.md §3), each with the caller's role and the team's
 * trek level (null when no approved trek-role member).
 */
export const getMyTeamsService = async (userId: string): Promise<MyTeam[]> => {
  const memberships = await findMyTeams(userId);

  return memberships.map(({ role, joinedAt, team }) => {
    const level = teamMaxDifficulty(team.members.flatMap((member) => vendorRoles(member.user.vendorProfile)));

    return {
      id: team.id,
      name: team.name,
      logoUrl: team.logoUrl,
      role,
      joinedAt,
      maxDifficulty: level?.maxDifficulty ?? null,
      highestVendorType: level?.vendorType ?? null,
    };
  });
};

const requireActiveMembership = async (teamId: string, userId: string) => {
  const membership = await findTeamMember(teamId, userId);

  if (!membership || membership.status !== "ACTIVE") {
    throw new CustomError("You are not an active member of this team", 403);
  }

  return membership;
};

/** The account chosen last in the switcher (team-accounts-checklist.md §5); null is the personal one. */
export const getActiveAccountService = async (userId: string): Promise<{ teamId: string | null }> => {
  const teamId = await findActiveTeamId(userId);
  const membership = teamId ? await findTeamMember(teamId, userId) : null;

  return { teamId: membership?.status === "ACTIVE" ? teamId : null };
};

export const setActiveAccountService = async (userId: string, teamId: string | null): Promise<{ teamId: string | null }> => {
  if (teamId) await requireActiveMembership(teamId, userId);
  await saveActiveTeamId(userId, teamId);

  return { teamId };
};

/**
 * Ends a membership and deals with what the team can no longer lead: the owner
 * and staff are told which published packages stopped taking bookings, and
 * booked departures get their deadline (team-accounts-checklist.md §6).
 */
const endMembership = async (teamId: string, member: { id: string; userId: string }, status: "LEFT" | "REMOVED"): Promise<TeamMembershipEnded> => {
  const affectedPackages = await membershipImpact(teamId, member.userId);
  const result = await endTeamMembership(member.id, status);

  if (affectedPackages.length) {
    await bestEffort("Paused packages email failed", async () => {
      const owner = await findTeamOwnerContact(teamId);
      if (!owner) return;

      const lines = [
        `A member ${status === "LEFT" ? "left" : "was removed from"} ${owner.teamName}. These packages stay visible but take no bookings until a qualified guide joins:`,
        ...affectedPackages.map(({ id, title }) => title ?? id),
      ];
      await bestEffort("Paused packages staff email failed", () => notifyStaff(`${owner.teamName}: packages stopped taking bookings`, lines));
      await sendNotice(owner.email, "Some of your packages stopped taking bookings", lines);
    });
  }
  await bestEffort("Team recovery check failed", () => syncTeamRecovery(teamId));

  return { ...result, affectedPackages };
};

/**
 * A member leaves a team (§4). The owner must hand over ownership first.
 * The team's level follows its remaining members: packages above it stay
 * visible but take no bookings until the team qualifies again (§6).
 */
export const leaveTeamService = async (userId: string, teamId: string): Promise<TeamMembershipEnded> => {
  const membership = await requireActiveMembership(teamId, userId);

  if (membership.role === "OWNER") {
    throw new CustomError("Hand over ownership to another member before leaving the team", 409);
  }

  const result = await endMembership(teamId, { id: membership.id, userId }, "LEFT");
  logger.info({ userId, teamId }, "Team member left");

  return result;
};

/** The owner removes a member (§4). */
export const removeTeamMemberService = async (
  userId: string,
  teamId: string,
  memberUserId: string,
): Promise<TeamMembershipEnded> => {
  const owner = await requireActiveMembership(teamId, userId);

  if (owner.role !== "OWNER") {
    throw new CustomError("Only the team owner can remove members", 403);
  }

  if (memberUserId === userId) {
    throw new CustomError("Hand over ownership instead of removing yourself", 409);
  }

  const member = await findTeamMember(teamId, memberUserId);

  if (!member || member.status !== "ACTIVE") {
    throw new CustomError("Team member not found", 404);
  }

  const result = await endMembership(teamId, { id: member.id, userId: memberUserId }, "REMOVED");
  logger.info({ userId, teamId, memberUserId }, "Team member removed");

  return result;
};

/** The owner hands the team to another active member, who becomes OWNER. */
export const transferTeamOwnershipService = async (
  userId: string,
  teamId: string,
  newOwnerUserId: string,
): Promise<TeamMembershipChange> => {
  const owner = await requireActiveMembership(teamId, userId);

  if (owner.role !== "OWNER") {
    throw new CustomError("Only the team owner can hand over ownership", 403);
  }

  if (newOwnerUserId === userId) {
    throw new CustomError("You already own this team", 409);
  }

  const member = await findTeamMember(teamId, newOwnerUserId);

  if (!member || member.status !== "ACTIVE") {
    throw new CustomError("The new owner must be an active member of the team", 400);
  }

  const result = await transferTeamOwnership(owner.id, member.id);
  logger.info({ userId, teamId, newOwnerUserId }, "Team ownership transferred");

  return result;
};

export async function previewMembershipImpact(userId: string, teamId: string, leavingUserId: string) {
  const member = await requireActiveMembership(teamId, userId);
  if (userId !== leavingUserId && member.role !== "OWNER") throw new CustomError("Only the owner can preview removal of another member", 403);
  await requireActiveMembership(teamId, leavingUserId);
  return { affectedPackages: await membershipImpact(teamId, leavingUserId) };
}
