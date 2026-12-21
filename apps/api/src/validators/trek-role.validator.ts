import { z } from "@hono/zod-openapi";
import { TableQuerySchema } from "../utils/table-page.js";
import { CreateUserCertificationSchema } from "./onboarding.validator.js";

export const CreateTrekRoleRequestSchema = z.object({
  requestedRole: z.enum(["LOCAL_TRAIL_GUIDE", "TREK_LEADER", "MOUNTAINEER"]).openapi({
    description: "Must reach harder treks than the vendor's current roles.",
    example: "TREK_LEADER",
  }),
  documents: z.array(CreateUserCertificationSchema).max(10).default([]).openapi({
    description: "The role's required certificates (document rules) that staff have not approved before.",
  }),
});

export const RejectTrekRoleRequestSchema = z.object({
  rejectionReason: z.string().trim().min(5).max(500).openapi({ example: "The BMC certificate is not readable" }),
});

/** Lists that staff work through: open requests unless another status is asked for. */
export const ReviewQueueQuerySchema = TableQuerySchema.extend({
  status: z.enum(["PENDING", "APPROVED", "REJECTED"]).default("PENDING"),
});
