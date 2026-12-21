import type { PackageDetail } from "@/api/package/package.types";

/** With "all ages" there is no minimum, and a child is anyone up to this age (package-creation.md §4). */
const ALL_AGES_MAX_CHILD_AGE = 18;

/** Whether children can join a trek, and at what ages. */
export interface ChildPolicy {
  allowed: boolean;
  /** Years, both included; null when there is no limit. */
  minAge: number | null;
  maxAge: number | null;
}

/** Follows the vendor's choice in the Pricing step. */
export function childPolicyOf({ participants, minChildAge, maxChildAge }: Pick<PackageDetail, "participants" | "minChildAge" | "maxChildAge">): ChildPolicy {
  if (participants === "ADULTS_ONLY") return { allowed: false, minAge: null, maxAge: null };
  if (participants === "ALL_AGES") return { allowed: true, minAge: null, maxAge: ALL_AGES_MAX_CHILD_AGE };
  return { allowed: true, minAge: minChildAge, maxAge: maxChildAge };
}

/** "Ages 5–12", "From 5 years", "Up to 12 years", or null when unknown. */
export function childAgesText({ minAge, maxAge }: ChildPolicy): string | null {
  if (minAge !== null && maxAge !== null) return `Ages ${minAge}–${maxAge}`;
  if (minAge !== null) return `From ${minAge} years`;
  return maxAge !== null ? `Up to ${maxAge} years` : null;
}
