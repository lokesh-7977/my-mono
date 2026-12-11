/**
 * Which treks a vendor may build a package on: every rule in one place.
 *
 * Only trek roles (TREK_ROLES) and admins build packages on master treks. Experience roles
 * (Experience Organiser, Activity Host, Camp Operator) never do, unless staff also approve a
 * trek role for them. Within the trek roles, each difficulty lists the certificates it requires
 * (keys of REQUIRED_DOCUMENTS in components/onboarding/certificate.config.ts), and a role may
 * offer a trek when the documents its onboarding requires include all of them. Access follows
 * the role, not certificates uploaded later.
 *
 * Shaped like an API response on purpose: when staff manage this, the backend can serve the
 * same shape. Context and backend handover: apps/docs/context/package/trek-access-rules.md.
 * Change a rule here, then update that doc.
 */
import type { Difficulty } from "@/api/master-trek/master-trek.types";
import type { VendorType } from "@/api/onboarding/onboarding.types";
import { requiredTitle, requirementsFor, type Requirement } from "@/components/onboarding/certificate.config";

export const DIFFICULTY_ORDER: readonly Difficulty[] = ["EASY", "MODERATE", "DIFFICULT", "PRO"];

export const DIFFICULTY_LABEL: Record<Difficulty, string> = { EASY: "Easy", MODERATE: "Moderate", DIFFICULT: "Difficult", PRO: "Pro" };

/** Roles that may build packages on master treks (admins too, see ADMIN_MAX_DIFFICULTY). */
export const TREK_ROLES: readonly VendorType[] = ["LOCAL_TRAIL_GUIDE", "TREK_LEADER", "MOUNTAINEER"];

/** Admins may build packages on every trek. */
export const ADMIN_MAX_DIFFICULTY: Difficulty = "PRO";

/** Certificates needed to offer treks of each difficulty. */
export const TREK_ACCESS: Record<Difficulty, { requires: readonly Requirement[] }> = {
    // Identity only: Local Trail Guide.
    EASY: { requires: ["IDENTITY"] },
    // BMC: Trek Leader.
    MODERATE: { requires: ["IDENTITY", "BMC"] },
    // AMC, Search and Rescue and Wilderness First Aid: Mountaineer.
    DIFFICULT: { requires: ["IDENTITY", "AMC", "SEARCH_AND_RESCUE", "WILDERNESS_FIRST_AID"] },
    PRO: { requires: ["IDENTITY", "AMC", "SEARCH_AND_RESCUE", "WILDERNESS_FIRST_AID"] },
};

// ---------------------------------------------------------------------------
// Readers (the trek select step uses these, never the data directly)
// ---------------------------------------------------------------------------

const rank = (difficulty: Difficulty) => DIFFICULTY_ORDER.indexOf(difficulty);

/** Certificates a role's onboarding guarantees (its required documents). */
const certificatesOf = (role: VendorType | undefined) => new Set<Requirement>(requirementsFor(role));

export const isTrekRole = (role: VendorType | undefined) => role !== undefined && TREK_ROLES.includes(role);

/** Whether a role may offer treks of this difficulty (never for experience roles). */
export const canOffer = (role: VendorType | undefined, difficulty: Difficulty) => {
    if (!isTrekRole(role)) return false;
    const held = certificatesOf(role);
    return TREK_ACCESS[difficulty].requires.every((requirement) => held.has(requirement));
};

/** The hardest difficulty a role may offer (null when not even Easy, e.g. no role). */
export const maxDifficultyFor = (role: VendorType | undefined): Difficulty | null =>
    [...DIFFICULTY_ORDER].reverse().find((difficulty) => canOffer(role, difficulty)) ?? null;

/** The hardest difficulty any of these roles may offer: the vendor's own, or one of their teams' best member. */
export const maxDifficultyForAny = (roles: readonly (VendorType | undefined)[]): Difficulty | null =>
    roles.map(maxDifficultyFor).reduce<Difficulty | null>((best, next) => (next && (!best || rank(next) > rank(best)) ? next : best), null);

export const isHarder = (difficulty: Difficulty, than: Difficulty | null) => than === null || rank(difficulty) > rank(than);

/** Certificate titles a trek of this difficulty needs, e.g. ["Basic Mountaineering Course (BMC)"] (Identity Proof left out). */
export const certificatesNeededFor = (difficulty: Difficulty) =>
    TREK_ACCESS[difficulty].requires.filter((requirement) => requirement !== "IDENTITY").map(requiredTitle);
