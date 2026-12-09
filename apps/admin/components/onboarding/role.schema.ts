import { z } from "zod";

/** Values match the API's VendorType. CAMP_OPERATOR is not offered yet. */
export const VENDOR_ROLES = ["TREK_LEADER", "LOCAL_TRAIL_GUIDE", "MOUNTAINEER", "EXPERIENCE_ORGANIZER", "ACTIVITY_HOST"] as const;

export const roleSchema = z.object({
  vendorType: z.enum(VENDOR_ROLES, "Choose the role that fits you best"),
});

export type RoleValues = z.infer<typeof roleSchema>;

/** No role preselected: it can't be changed after saving yet, so the vendor picks it on purpose. */
export const ROLE_DEFAULTS: Partial<RoleValues> = {};
