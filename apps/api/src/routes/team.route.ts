import { previewMembershipImpact } from "../services/team.service.js";
import { CustomError } from "../utils/custom-error.js";
import { TableQuerySchema } from "../utils/table-page.js";
import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import { acceptTeamInvitationController, createTeam, getMyTeamInvitationsController, getTeamBookingsController, getTeamDashboardController, getTeamDetailsController, getTeamMembersController, getTeamPublicProfileController, inviteTeamVendorController, inviteVendorOnboardingController, rejectTeamInvitationController, searchTeamVendorsController, updateTeamController, getMyTeamsController, getActiveAccountController, setActiveAccountController, leaveTeamController, removeTeamMemberController, transferTeamOwnershipController } from "../controllers/team.controller.js";
import { authMiddleware, requireRole } from "../middlewares/auth.middleware.js";
import { CreateTeamSchema, InviteTeamVendorSchema, InviteVendorOnboardingSchema, SearchTeamVendorQuerySchema, TeamBookingsQuerySchema, TeamDashboardParamsSchema, TeamIdParamSchema, TeamInvitationParamSchema, UpdateTeamSchema, TeamMemberParamSchema, TransferTeamOwnershipSchema, ActiveAccountSchema } from "../validators/team.validator.js";

export const teamRoutes = new OpenAPIHono();

const ErrorSchema = z
  .object({
    success: z.boolean().openapi({ example: false }),
    message: z.string().openapi({ example: "Error message" }),
  })
  .openapi("TeamErrorResponse");

const SuccessSchema = z
  .object({
    success: z.boolean().openapi({ example: true }),
    message: z.string().openapi({ example: "Success message" }),
    data: z.any().optional(),
  })
  .openapi("TeamSuccessResponse");

const errors = (descriptions: Record<number, string>) =>
  Object.fromEntries(
    Object.entries(descriptions).map(([status, description]) => [
      status,
      { content: { "application/json": { schema: ErrorSchema } }, description },
    ]),
  );

// Registered before /{teamId} so "mine" is not read as a team id.
teamRoutes.openapi(
  createRoute({
    method: "get",
    path: "/mine",
    tags: ["Team"],
    summary: "My teams (account switcher)",
    description:
      "Teams the caller is an active member of, with the caller's role (OWNER / MEMBER) and the team's trek level: maxDifficulty and highestVendorType from its best approved trek-role member (null when it has none).",
    security: [{ bearerAuth: [] }],
    responses: {
      200: { content: { "application/json": { schema: SuccessSchema } }, description: "Teams fetched successfully" },
      ...errors({ 401: "Unauthorized", 403: "Not a vendor", 500: "Failed to fetch your teams" }),
    },
    middleware: [authMiddleware, requireRole("VENDOR")],
  }),
  getMyTeamsController as any,
);

// Registered before /{teamId} for the same reason.
teamRoutes.openapi(
  createRoute({
    method: "get",
    path: "/active-account",
    tags: ["Team"],
    summary: "The account the vendor acts as",
    description: "teamId of the team chosen last, on any device, or null for the personal account. A team the vendor has left counts as null.",
    security: [{ bearerAuth: [] }],
    responses: {
      200: { content: { "application/json": { schema: SuccessSchema } }, description: "Active account" },
      ...errors({ 401: "Unauthorized", 403: "Not a vendor", 500: "Failed to fetch the active account" }),
    },
    middleware: [authMiddleware, requireRole("VENDOR")],
  }),
  getActiveAccountController as any,
);

teamRoutes.openapi(
  createRoute({
    method: "put",
    path: "/active-account",
    tags: ["Team"],
    summary: "Switch account",
    description: "Only remembers the choice. Lists and edits keep taking teamId and check membership themselves.",
    security: [{ bearerAuth: [] }],
    request: { body: { required: true, content: { "application/json": { schema: ActiveAccountSchema } } } },
    responses: {
      200: { content: { "application/json": { schema: SuccessSchema } }, description: "Account switched" },
      ...errors({ 400: "Invalid body", 401: "Unauthorized", 403: "Not an active member of this team", 500: "Failed to switch account" }),
    },
    middleware: [authMiddleware, requireRole("VENDOR")],
  }),
  setActiveAccountController as any,
);

teamRoutes.openapi(
  createRoute({
    method: "post",
    path: "/{teamId}/leave",
    tags: ["Team"],
    summary: "Leave a team",
    description:
      "The caller's membership becomes LEFT. The owner must hand over ownership first (409). The team's level follows its remaining members: packages above it stay visible but take no bookings until the team qualifies again. Returns affectedPackages.",
    security: [{ bearerAuth: [] }],
    request: { params: TeamIdParamSchema },
    responses: {
      200: { content: { "application/json": { schema: SuccessSchema } }, description: "You left the team" },
      ...errors({ 401: "Unauthorized", 403: "Not an active member", 409: "The owner must hand over ownership first", 500: "Failed to leave the team" }),
    },
    middleware: [authMiddleware, requireRole("VENDOR")],
  }),
  leaveTeamController as any,
);

teamRoutes.openapi(
  createRoute({
    method: "delete",
    path: "/{teamId}/members/{userId}",
    tags: ["Team"],
    summary: "Remove a team member (owner)",
    description: "The member's membership becomes REMOVED. Owner only; the owner can't remove themselves.",
    security: [{ bearerAuth: [] }],
    request: { params: TeamMemberParamSchema },
    responses: {
      200: { content: { "application/json": { schema: SuccessSchema } }, description: "Team member removed" },
      ...errors({ 401: "Unauthorized", 403: "Not the team owner", 404: "Team member not found", 409: "The owner can't remove themselves", 500: "Failed to remove the team member" }),
    },
    middleware: [authMiddleware, requireRole("VENDOR")],
  }),
  removeTeamMemberController as any,
);

teamRoutes.openapi(
  createRoute({
    method: "post",
    path: "/{teamId}/transfer-ownership",
    tags: ["Team"],
    summary: "Hand over team ownership (owner)",
    description: "Another active member becomes OWNER; the caller stays in the team as a MEMBER.",
    security: [{ bearerAuth: [] }],
    request: {
      params: TeamIdParamSchema,
      body: { required: true, content: { "application/json": { schema: TransferTeamOwnershipSchema } } },
    },
    responses: {
      200: { content: { "application/json": { schema: SuccessSchema } }, description: "Team ownership handed over" },
      ...errors({ 400: "The new owner is not an active member", 401: "Unauthorized", 403: "Not the team owner", 409: "Already the owner", 500: "Failed to hand over ownership" }),
    },
    middleware: [authMiddleware, requireRole("VENDOR")],
  }),
  transferTeamOwnershipController as any,
);

teamRoutes.openapi(
  createRoute({
    method: "post",
    path: "/",
    tags: ["Team"],
    summary: "Create a team",
    security: [
      {
        bearerAuth: [],
      },
    ],
    request: {
      body: {
        content: {
          "application/json": {
            schema: CreateTeamSchema,
          },
        },
      },
    },
    responses: {
      201: {
        content: {
          "application/json": {
            schema: SuccessSchema,
          },
        },
        description: "Team created successfully",
      },
      400: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Invalid request body",
      },
      401: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Unauthorized",
      },
      403: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Forbidden - Approved vendor only",
      },
      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Failed to create team",
      },
    },
    middleware: [authMiddleware, requireRole("VENDOR")],
  }),
  createTeam as any,
);

teamRoutes.openapi(
  createRoute({
    method: "get",
    path: "/vendors/search",

    tags: ["Team"],

    summary: "Search approved vendors for team",

    security: [
      {
        bearerAuth: [],
      },
    ],

    request: {
      query: SearchTeamVendorQuerySchema,
    },

    responses: {
      200: {
        content: {
          "application/json": {
            schema: SuccessSchema.extend({ nextCursor: z.string().nullable(), hasNextPage: z.boolean() }),
          },
        },
        description: "Vendors fetched successfully",
      },

      400: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Invalid search query",
      },

      401: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Unauthorized",
      },

      403: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Forbidden - Vendor only",
      },

      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Failed to search vendors",
      },
    },

    middleware: [
      authMiddleware,
      requireRole("VENDOR"),
    ],
  }),

  searchTeamVendorsController as any,
);

teamRoutes.openapi(
  createRoute({
    method: "post",
    path: "/{teamId}/invitations",

    tags: ["Team"],

    summary: "Invite an approved vendor to team",

    security: [
      {
        bearerAuth: [],
      },
    ],

    request: {
      params: z.object({
        teamId: z.string().min(1).openapi({
          example: "019abc123team",
        }),
      }),

      body: {
        content: {
          "application/json": {
            schema: InviteTeamVendorSchema,
          },
        },
      },
    },

    responses: {
      201: {
        content: {
          "application/json": {
            schema: SuccessSchema,
          },
        },
        description: "Team invitation sent successfully",
      },

      400: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Invalid request",
      },

      401: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Unauthorized",
      },

      403: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Only team owner can invite members",
      },

      404: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Team or approved vendor not found",
      },

      409: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Vendor already invited or already a member",
      },

      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Failed to send team invitation",
      },
    },

    middleware: [
      authMiddleware,
      requireRole("VENDOR"),
    ],
  }),

  inviteTeamVendorController as any,
);

teamRoutes.openapi(
  createRoute({
    method: "post",
    path: "/{teamId}/onboarding-invitations",

    tags: ["Team"],

    summary: "Invite user to complete vendor onboarding",

    security: [
      {
        bearerAuth: [],
      },
    ],

    request: {
      params: z.object({
        teamId: z.string().min(1).openapi({
          example: "019abc123team",
        }),
      }),

      body: {
        content: {
          "application/json": {
            schema: InviteVendorOnboardingSchema,
          },
        },
      },
    },

    responses: {
      201: {
        content: {
          "application/json": {
            schema: SuccessSchema,
          },
        },
        description: "Vendor onboarding invitation sent successfully",
      },

      400: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Invalid request",
      },

      401: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Unauthorized",
      },

      403: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Only team owner can send invitations",
      },

      404: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Team not found",
      },

      409: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Invitation already exists or user is already a vendor",
      },

      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Failed to send vendor onboarding invitation",
      },
    },

    middleware: [
      authMiddleware,
      requireRole("VENDOR"),
    ],
  }),

  inviteVendorOnboardingController as any,
);

teamRoutes.openapi(
  createRoute({
    method: "get",
    path: "/invitations/me",
    tags: ["Team"],
    summary: "Get my pending team invitations",

    security: [
      {
        bearerAuth: [],
      },
    ],

    request: { query: TableQuerySchema },
    responses: {
      200: {
        content: {
          "application/json": {
            schema: SuccessSchema.extend({ nextCursor: z.string().nullable(), hasNextPage: z.boolean() }),
          },
        },
        description:
          "Team invitations fetched successfully",
      },

      401: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Unauthorized",
      },

      403: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Forbidden",
      },

      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Failed to fetch team invitations",
      },
    },

    middleware: [
      authMiddleware
    ],
  }),

  getMyTeamInvitationsController as any,
);

teamRoutes.openapi(
  createRoute({
    method: "patch",
    path: "/invitations/{invitationId}/accept",
    tags: ["Team"],
    summary: "Accept team invitation",

    security: [
      {
        bearerAuth: [],
      },
    ],

    request: {
      params: TeamInvitationParamSchema,
    },

    responses: {
      200: {
        content: {
          "application/json": {
            schema: SuccessSchema,
          },
        },
        description:
          "Team invitation accepted successfully",
      },

      400: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Invalid invitation",
      },

      401: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Unauthorized",
      },

      403: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Forbidden",
      },

      404: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Invitation not found",
      },

      409: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Already a team member",
      },

      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Failed to accept team invitation",
      },
    },

    middleware: [
      authMiddleware
    ],
  }),

  acceptTeamInvitationController as any,
);


teamRoutes.openapi(
  createRoute({
    method: "patch",
    path: "/invitations/{invitationId}/reject",
    tags: ["Team"],
    summary: "Reject team invitation",

    security: [
      {
        bearerAuth: [],
      },
    ],

    request: {
      params: TeamInvitationParamSchema,
    },

    responses: {
      200: {
        content: {
          "application/json": {
            schema: SuccessSchema,
          },
        },
        description:
          "Team invitation rejected successfully",
      },

      400: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Invalid invitation",
      },

      401: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Unauthorized",
      },

      403: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Forbidden",
      },

      404: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Invitation not found",
      },

      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Failed to reject team invitation",
      },
    },

    middleware: [
      authMiddleware
    ],
  }),

  rejectTeamInvitationController as any,
);


teamRoutes.openapi(
  createRoute({
    method: "get",
    path: "/{teamId}/members",
    tags: ["Team"],
    summary: "Get active team members",

    security: [
      {
        bearerAuth: [],
      },
    ],

    request: {
      query: TableQuerySchema,
      params: TeamIdParamSchema,
    },

    responses: {
      200: {
        content: {
          "application/json": {
            schema: SuccessSchema.extend({ nextCursor: z.string().nullable(), hasNextPage: z.boolean() }),
          },
        },
        description:
          "Team members fetched successfully",
      },

      400: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Invalid team ID",
      },

      401: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Unauthorized",
      },

      404: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Team not found",
      },

      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Failed to fetch team members",
      },
    },

    middleware: [
      authMiddleware,
      requireRole("VENDOR"),
    ],
  }),

  getTeamMembersController as any,
);

teamRoutes.openapi(
  createRoute({
    method: "get",
    path: "/{teamId}",
    tags: ["Team"],
    summary: "Get team details",

    security: [
      {
        bearerAuth: [],
      },
    ],

    request: {
      params: TeamIdParamSchema,
    },

    responses: {
      200: {
        content: {
          "application/json": {
            schema: SuccessSchema,
          },
        },
        description:
          "Team details fetched successfully",
      },

      400: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Invalid team ID",
      },

      401: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Unauthorized",
      },

      404: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Team not found",
      },

      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Failed to fetch team details",
      },
    },

    middleware: [
      authMiddleware,
      requireRole("VENDOR"),
    ],
  }),

  getTeamDetailsController as any,
);


teamRoutes.openapi(
  createRoute({
    method: "patch",
    path: "/{teamId}",
    tags: ["Team"],
    summary: "Update team profile",

    security: [
      {
        bearerAuth: [],
      },
    ],

    request: {
      params: TeamIdParamSchema,

      body: {
        required: true,
        content: {
          "application/json": {
            schema: UpdateTeamSchema,
          },
        },
      },
    },

    responses: {
      200: {
        content: {
          "application/json": {
            schema: SuccessSchema,
          },
        },
        description: "Team updated successfully",
      },

      400: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Invalid request",
      },

      401: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Unauthorized",
      },

      403: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Only the team owner can update the team",
      },

      404: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Team not found",
      },

      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description: "Failed to update team",
      },
    },

    middleware: [
      authMiddleware,
      requireRole("VENDOR"),
    ],
  }),

  updateTeamController as any,
);

teamRoutes.openapi(
  createRoute({
    method: "get",

    path: "/{teamId}/public-profile",

    tags: ["Team"],

    summary: "Get team public profile",

    request: {
      params: TeamIdParamSchema,
    },

    responses: {
      200: {
        content: {
          "application/json": {
            schema: SuccessSchema,
          },
        },
        description:
          "Team profile fetched successfully",
      },

      400: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Team ID is required",
      },

      404: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Team not found",
      },

      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Failed to fetch team profile",
      },
    },
  }),

  getTeamPublicProfileController as any,
);


teamRoutes.openapi(
  createRoute({
    method: "get",

    path: "/{teamId}/dashboard",

    tags: ["Team"],

    summary:
      "Get team dashboard",

    security: [
      {
        bearerAuth: [],
      },
    ],

    request: {
      params:
        TeamDashboardParamsSchema,
    },

    responses: {
      200: {
        content: {
          "application/json": {
            schema: SuccessSchema,
          },
        },
        description:
          "Team dashboard fetched successfully",
      },

      401: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Unauthorized",
      },

      403: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Not an active team member",
      },

      404: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Team not found",
      },

      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Failed to fetch team dashboard",
      },
    },

    middleware: [
      authMiddleware,
      requireRole("VENDOR"),
    ],
  }),

  getTeamDashboardController as any,
);

teamRoutes.openapi(
  createRoute({
    method: "get",

    path: "/{teamId}/bookings",

    tags: ["Team"],

    summary:
      "Get team booking management data",

    security: [
      {
        bearerAuth: [],
      },
    ],

    request: {
      params:
        TeamDashboardParamsSchema,

      query:
        TeamBookingsQuerySchema,
    },

    responses: {
      200: {
        content: {
          "application/json": {
            schema: SuccessSchema,
          },
        },
        description:
          "Team bookings fetched successfully",
      },

      401: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Unauthorized",
      },

      403: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Not an active team member",
      },

      404: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Team not found",
      },

      500: {
        content: {
          "application/json": {
            schema: ErrorSchema,
          },
        },
        description:
          "Failed to fetch team bookings",
      },
    },

    middleware: [
      authMiddleware,
      requireRole("VENDOR"),
    ],
  }),

  getTeamBookingsController as any,
);

teamRoutes.openapi(createRoute({
  method: "get", path: "/{teamId}/members/{userId}/removal-impact", tags: ["Team"],
  summary: "Preview packages that would lose their qualified guide",
  security: [{ bearerAuth: [] }], middleware: [authMiddleware, requireRole("VENDOR")],
  request: { params: TeamMemberParamSchema },
  responses: { 200: { description: "Affected published packages", content: { "application/json": { schema: SuccessSchema } } }, 403: { description: "Forbidden" } },
}), async c => {
  try {
    const { teamId, userId } = c.req.valid("param");
    const data = await previewMembershipImpact(c.get("userId" as never), teamId, userId);
    return c.json({ success: true, data }, 200);
  } catch (error) {
    if (error instanceof CustomError) return c.json({ success: false, message: error.message }, error.statusCode as 403);
    throw error;
  }
});
