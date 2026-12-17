import type { PackageDetail } from "@/api/package/package.types";

/** Whether children can join a trek, and at what ages. */
export interface ChildPolicy {
  allowed: boolean;
  /** Years, both included; null when there is no limit, or we don't know it. */
  minAge: number | null;
  maxAge: number | null;
}

/**
 * Follows what the vendor chose. The API doesn't send that yet
 * (apps/docs/checklists/package/package-create-checklist.md §13), so until then a child price on any
 * open departure means the trek takes children, as on the vendor's calendar, and the ages stay unknown.
 */
export function childPolicyOf({ participants, minChildAge, maxChildAge, schedules }: Pick<PackageDetail, "participants" | "minChildAge" | "maxChildAge" | "schedules">): ChildPolicy {
  const allowed = participants ? participants !== "ADULTS_ONLY" : schedules.some((schedule) => schedule.price === null && schedule.childPrice !== null);
  return { allowed, minAge: minChildAge ?? null, maxAge: maxChildAge ?? null };
}

/** "Ages 5–12", "From 5 years", "Up to 12 years", or null when unknown. */
export function childAgesText({ minAge, maxAge }: ChildPolicy): string | null {
  if (minAge !== null && maxAge !== null) return `Ages ${minAge}–${maxAge}`;
  if (minAge !== null) return `From ${minAge} years`;
  return maxAge !== null ? `Up to ${maxAge} years` : null;
}
