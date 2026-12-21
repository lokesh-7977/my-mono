import type { ActivityState } from "@/api/package/package.types";

/** How each state reads to the vendor. */
export const ACTIVITY_STATUS: Record<ActivityState, { label: string; className: string }> = {
  ACTIVE: { label: "Active", className: "bg-magic-green/15 text-green-700" },
  INACTIVE: { label: "Inactive", className: "bg-zinc-100 text-zinc-600" },
  DRAFT: { label: "Draft", className: "bg-orange-100 text-orange-700" },
  CLOSED: { label: "Closed", className: "bg-zinc-100 text-zinc-500" },
};
