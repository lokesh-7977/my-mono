import { sendTablePage, type TableQuery } from "../utils/table-page.js";
import type { Context } from "hono";
import type { CreateTeamInput, InviteTeamVendorInput, InviteVendorOnboardingInput, SearchTeamVendorQuery, UpdateTeamInput } from "../types/index.js";
import * as TeamService from "../services/team.service.js";
import ApiResponse from "../utils/api-response.js";
import { CustomError } from "../utils/custom-error.js";
import { logger } from "../utils/logger.js";
import { acceptTeamInvitationService, getMyTeamInvitationsService, getTeamBookingsService, getTeamDashboardService, getTeamDetailsService, getTeamMembersService, getTeamPublicProfileService, inviteTeamVendorService, inviteVendorOnboardingService, rejectTeamInvitationService, searchTeamVendorsService, updateTeamService, getMyTeamsService, leaveTeamService, removeTeamMemberService, transferTeamOwnershipService } from "../services/team.service.js";

export const createTeam = async (
  c: Context,
): Promise<Response> => {
  try {
    const userId = c.get("userId") as string;

    const body = await c.req.json<CreateTeamInput>();

    const result = await TeamService.createTeamService(
      userId,
      body,
    );

    logger.info(
      { userId, teamId: result.id },
      "Team created successfully",
    );

    return ApiResponse.success(
      "Team created successfully",
      result,
      201,
    ).send(c);
  } catch (error) {
    logger.error(
      { error },
      "Failed to create team",
    );

    if (error instanceof CustomError) {
      return ApiResponse.error(
        error.message,
        error.statusCode,
      ).send(c);
    }

    return ApiResponse.error(
      "Failed to create team",
      500,
    ).send(c);
  }
};


export const searchTeamVendorsController = async (
  c: Context,
): Promise<Response> => {
  try {
    const query =
      c.req.valid("query" as never) as SearchTeamVendorQuery;

    const result = await searchTeamVendorsService(
      { ...query, search: query.search ?? query.q },
    );

    return sendTablePage(c, "Vendors fetched successfully", result, query.limit);
  } catch (error) {
    if (error instanceof CustomError) {
      return ApiResponse.error(
        error.message,
        error.statusCode,
      ).send(c);
    }

    return ApiResponse.error(
      "Failed to search vendors",
      500,
    ).send(c);
  }
};


export const inviteTeamVendorController = async (
  c: Context,
): Promise<Response> => {
  try {
    const userId = c.get("userId");
    const teamId = c.req.param("teamId");

    if (!teamId) {
      return ApiResponse.error(
        "Team ID is required",
        400,
      ).send(c);
    }

    const body =
      await c.req.json<InviteTeamVendorInput>();

    const result = await inviteTeamVendorService(
      userId,
      teamId,
      body,
    );

    return ApiResponse.success(
      "Team invitation sent successfully",
      result,
      201,
    ).send(c);
  } catch (error) {
    if (error instanceof CustomError) {
      return ApiResponse.error(
        error.message,
        error.statusCode,
      ).send(c);
    }

    return ApiResponse.error(
      "Failed to send team invitation",
      500,
    ).send(c);
  }
};


export const inviteVendorOnboardingController = async (
  c: Context,
): Promise<Response> => {
  try {
    const userId = c.get("userId");
    const teamId = c.req.param("teamId");

    if (!teamId) {
      return ApiResponse.error(
        "Team ID is required",
        400,
      ).send(c);
    }

    const body =
      await c.req.json<InviteVendorOnboardingInput>();

    const result =
      await inviteVendorOnboardingService(
        userId,
        teamId,
        body,
      );

    return ApiResponse.success(
      "Vendor onboarding invitation sent successfully",
      result,
      201,
    ).send(c);
  } catch (error) {
    if (error instanceof CustomError) {
      return ApiResponse.error(
        error.message,
        error.statusCode,
      ).send(c);
    }

    return ApiResponse.error(
      "Failed to send vendor onboarding invitation",
      500,
    ).send(c);
  }
};


export const getMyTeamInvitationsController = async (
  c: Context,
): Promise<Response> => {
  try {
    const userId = c.get("userId");

    const query = c.req.valid("query" as never) as TableQuery;
    const result = await getMyTeamInvitationsService(userId, query);

    return sendTablePage(c, "Team invitations fetched successfully", result, query.limit);

  } catch (error) {
    if (error instanceof CustomError) {
      return ApiResponse.error(
        error.message,
        error.statusCode,
      ).send(c);
    }

    return ApiResponse.error(
      "Failed to fetch team invitations",
      500,
    ).send(c);
  }
};

export const acceptTeamInvitationController = async (
  c: Context,
): Promise<Response> => {
  try {
    const userId = c.get("userId");

    const invitationId =
      c.req.param("invitationId");

    if (!invitationId) {
      return ApiResponse.error(
        "Invitation ID is required",
        400,
      ).send(c);
    }

    const result =
      await acceptTeamInvitationService(
        userId,
        invitationId,
      );

    return ApiResponse.success(
      "Team invitation accepted successfully",
      result,
      200,
    ).send(c);

  } catch (error) {
    if (error instanceof CustomError) {
      return ApiResponse.error(
        error.message,
        error.statusCode,
      ).send(c);
    }

    return ApiResponse.error(
      "Failed to accept team invitation",
      500,
    ).send(c);
  }
};


export const rejectTeamInvitationController = async (
  c: Context,
): Promise<Response> => {
  try {
    const userId = c.get("userId");

    const invitationId =
      c.req.param("invitationId");

    if (!invitationId) {
      return ApiResponse.error(
        "Invitation ID is required",
        400,
      ).send(c);
    }

    const result =
      await rejectTeamInvitationService(
        userId,
        invitationId,
      );

    return ApiResponse.success(
      "Team invitation rejected successfully",
      result,
      200,
    ).send(c);

  } catch (error) {
    if (error instanceof CustomError) {
      return ApiResponse.error(
        error.message,
        error.statusCode,
      ).send(c);
    }

    return ApiResponse.error(
      "Failed to reject team invitation",
      500,
    ).send(c);
  }
};

export const getTeamMembersController = async (
  c: Context,
): Promise<Response> => {
  try {
    const teamId = c.req.param("teamId");

    if (!teamId) {
      return ApiResponse.error(
        "Team ID is required",
        400,
      ).send(c);
    }

    const query = c.req.valid("query" as never) as TableQuery;
    const result = await getTeamMembersService(teamId, query);

    return sendTablePage(c, "Team members fetched successfully", result, query.limit);

  } catch (error) {
    if (error instanceof CustomError) {
      return ApiResponse.error(
        error.message,
        error.statusCode,
      ).send(c);
    }

    return ApiResponse.error(
      "Failed to fetch team members",
      500,
    ).send(c);
  }
};

export const getTeamDetailsController = async (
  c: Context,
): Promise<Response> => {
  try {
    const teamId = c.req.param("teamId");

    if (!teamId) {
      return ApiResponse.error(
        "Team ID is required",
        400,
      ).send(c);
    }

    const result =
      await getTeamDetailsService(teamId);

    return ApiResponse.success(
      "Team details fetched successfully",
      result,
      200,
    ).send(c);

  } catch (error) {
    if (error instanceof CustomError) {
      return ApiResponse.error(
        error.message,
        error.statusCode,
      ).send(c);
    }

    logger.error({ error }, "Failed to fetch team details");

    return ApiResponse.error(
      "Failed to fetch team details",
      500,
    ).send(c);
  }
};


export const updateTeamController = async (
  c: Context,
): Promise<Response> => {
  try {
    const userId = c.get("userId");
    const teamId = c.req.param("teamId");

    if (!teamId) {
      return ApiResponse.error(
        "Team ID is required",
        400,
      ).send(c);
    }

    const body =
      await c.req.json<UpdateTeamInput>();

    const result =
      await updateTeamService(
        userId,
        teamId,
        body,
      );

    return ApiResponse.success(
      "Team updated successfully",
      result,
      200,
    ).send(c);

  } catch (error) {
    if (error instanceof CustomError) {
      return ApiResponse.error(
        error.message,
        error.statusCode,
      ).send(c);
    }

    return ApiResponse.error(
      "Failed to update team",
      500,
    ).send(c);
  }
};

export const getTeamPublicProfileController = async (
  c: Context,
): Promise<Response> => {
  try {
    const teamId =
      c.req.param("teamId");

    if (!teamId) {
      return ApiResponse.error(
        "Team ID is required",
        400,
      ).send(c);
    }

    const result =
      await getTeamPublicProfileService(
        teamId,
      );

    logger.info(
      { teamId },
      "Team public profile fetched successfully",
    );

    return ApiResponse.success(
      "Team profile fetched successfully",
      result,
      200,
    ).send(c);

  } catch (error) {
    logger.error(
      { error },
      "Failed to fetch team public profile",
    );

    if (error instanceof CustomError) {
      return ApiResponse.error(
        error.message,
        error.statusCode,
      ).send(c);
    }

    return ApiResponse.error(
      "Failed to fetch team profile",
      500,
    ).send(c);
  }
};

export const getTeamDashboardController = async (
  c: Context,
): Promise<Response> => {
  try {
    const userId = c.get("userId");
    const teamId = c.req.param("teamId");

    if (!teamId) {
      logger.warn(
        { userId },
        "Get team dashboard failed: team ID is required",
      );

      return ApiResponse.error(
        "Team ID is required",
        400,
      ).send(c);
    }

    const result =
      await getTeamDashboardService(
        userId,
        teamId,
      );

    logger.info(
      {
        userId,
        teamId,
      },
      "Team dashboard fetched successfully",
    );

    return ApiResponse.success(
      "Team dashboard fetched successfully",
      result,
      200,
    ).send(c);

  } catch (error) {
    if (error instanceof CustomError) {
      logger.warn(
        {
          error,
          userId: c.get("userId"),
          teamId: c.req.param("teamId"),
        },
        "Failed to fetch team dashboard",
      );

      return ApiResponse.error(
        error.message,
        error.statusCode,
      ).send(c);
    }

    logger.error(
      {
        error,
        userId: c.get("userId"),
        teamId: c.req.param("teamId"),
      },
      "Failed to fetch team dashboard",
    );

    return ApiResponse.error(
      "Failed to fetch team dashboard",
      500,
    ).send(c);
  }
};

export const getTeamBookingsController = async (
  c: Context,
): Promise<Response> => {
  try {
    const userId = c.get("userId");
    const teamId = c.req.param("teamId");

    if (!teamId) {
      logger.warn(
        { userId },
        "Get team bookings failed: team ID is required",
      );

      return ApiResponse.error(
        "Team ID is required",
        400,
      ).send(c);
    }

    const query =
      c.req.valid("query" as never);

    const result =
      await getTeamBookingsService(
        userId,
        teamId,
        query,
      );

    logger.info(
      {
        userId,
        teamId,
      },
      "Team bookings fetched successfully",
    );

    return ApiResponse.success(
      "Team bookings fetched successfully",
      result,
      200,
    ).send(c);

  } catch (error) {
    if (error instanceof CustomError) {
      logger.warn(
        {
          error,
          userId: c.get("userId"),
          teamId: c.req.param("teamId"),
        },
        "Failed to fetch team bookings",
      );

      return ApiResponse.error(
        error.message,
        error.statusCode,
      ).send(c);
    }

    logger.error(
      {
        error,
        userId: c.get("userId"),
        teamId: c.req.param("teamId"),
      },
      "Failed to fetch team bookings",
    );

    return ApiResponse.error(
      "Failed to fetch team bookings",
      500,
    ).send(c);
  }
};

/** Runs a team action and maps CustomError to its status; anything else is a 500. */
const teamAction = async (
  c: Context,
  failure: string,
  run: () => Promise<{ message: string; data: unknown }>,
): Promise<Response> => {
  try {
    const { message, data } = await run();
    return ApiResponse.success(message, data, 200).send(c);
  } catch (error) {
    if (error instanceof CustomError) {
      logger.warn({ userId: c.get("userId"), error: error.message }, failure);
      return ApiResponse.error(error.message, error.statusCode).send(c);
    }

    logger.error({ userId: c.get("userId"), error }, failure);
    return ApiResponse.error(failure, 500).send(c);
  }
};

export const getMyTeamsController = (c: Context) =>
  teamAction(c, "Failed to fetch your teams", async () => ({
    message: "Teams fetched successfully",
    data: await getMyTeamsService(c.get("userId")),
  }));

export const leaveTeamController = (c: Context) =>
  teamAction(c, "Failed to leave the team", async () => ({
    message: "You left the team",
    data: await leaveTeamService(c.get("userId"), c.req.param("teamId")!),
  }));

export const removeTeamMemberController = (c: Context) =>
  teamAction(c, "Failed to remove the team member", async () => ({
    message: "Team member removed",
    data: await removeTeamMemberService(c.get("userId"), c.req.param("teamId")!, c.req.param("userId")!),
  }));

export const transferTeamOwnershipController = (c: Context) =>
  teamAction(c, "Failed to hand over ownership", async () => {
    const body = c.req.valid("json" as never) as { userId: string };
    return {
      message: "Team ownership handed over",
      data: await transferTeamOwnershipService(c.get("userId"), c.req.param("teamId")!, body.userId),
    };
  });
