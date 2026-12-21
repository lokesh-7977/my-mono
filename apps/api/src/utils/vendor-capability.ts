import type { Difficulty, VendorType } from "@mono/database";
import { REQUIRED_DOCUMENTS } from "./onboarding-documents.js";

/**
 * Trek access (apps/docs/context/package/trek-access-rules.md, mirrored by
 * apps/admin/components/trek/trek-create/trek-access.config.ts).
 *
 * Only trek roles build packages on master treks; experience roles never do.
 * A trek role reaches a difficulty when its onboarding requires every
 * certificate that difficulty requires, so the levels follow
 * REQUIRED_DOCUMENTS and a rule change is made in one place.
 */

export const DIFFICULTY_RANK: Record<Difficulty, number> = {
  EASY: 1,
  MODERATE: 2,
  DIFFICULT: 3,
  PRO: 4,
};

export const DIFFICULTY_ORDER = (Object.keys(DIFFICULTY_RANK) as Difficulty[])
  .sort((a, b) => DIFFICULTY_RANK[a] - DIFFICULTY_RANK[b]);

/** Roles that may build packages on master treks. */
export const TREK_ROLES: readonly VendorType[] = [
  "LOCAL_TRAIL_GUIDE",
  "TREK_LEADER",
  "MOUNTAINEER",
];

/** Labels of REQUIRED_DOCUMENTS each difficulty needs (context doc §2). */
export const TREK_ACCESS: Record<Difficulty, string[]> = {
  EASY: ["Identity Proof"],
  MODERATE: ["Identity Proof", "Basic Mountaineering Course (BMC)"],
  DIFFICULT: [
    "Identity Proof",
    "Advanced Mountaineering Course (AMC)",
    "Search and Rescue",
    "Wilderness First Aid",
  ],
  PRO: [
    "Identity Proof",
    "Advanced Mountaineering Course (AMC)",
    "Search and Rescue",
    "Wilderness First Aid",
  ],
};

/** Staff build packages on every trek. */
export const ADMIN_MAX_DIFFICULTY: Difficulty = "PRO";

export const isTrekRole = (vendorType: VendorType | null | undefined): vendorType is VendorType =>
  Boolean(vendorType && TREK_ROLES.includes(vendorType));

const requiredLabels = (vendorType: VendorType) =>
  new Set(
    REQUIRED_DOCUMENTS
      .filter((rule) => !rule.roles || rule.roles.includes(vendorType))
      .map((rule) => rule.label),
  );

/**
 * Highest difficulty a role may offer, or null for experience roles (and
 * trek roles whose onboarding doesn't reach even Easy).
 */
export const trekMaxDifficulty = (
  vendorType: VendorType | null | undefined,
): Difficulty | null => {
  if (!isTrekRole(vendorType)) {
    return null;
  }

  const has = requiredLabels(vendorType);
  let best: Difficulty | null = null;

  for (const difficulty of DIFFICULTY_ORDER) {
    if (TREK_ACCESS[difficulty].every((label) => has.has(label))) {
      best = difficulty;
    }
  }

  return best;
};

/** Every role a vendor holds: the onboarding role, and an approved trek role upgrade (trek-access-checklist.md §3). */
export const vendorRoles = (
  profile: { vendorType?: VendorType | null; trekRole?: VendorType | null } | null | undefined,
): VendorType[] =>
  [profile?.vendorType, profile?.trekRole].filter((role): role is VendorType => Boolean(role));

/** Best trek level among members, ignoring experience roles; null when none. */
export const teamMaxDifficulty = (
  memberVendorTypes: Array<VendorType | null | undefined>,
): { maxDifficulty: Difficulty; vendorType: VendorType } | null => {
  let best: { maxDifficulty: Difficulty; vendorType: VendorType } | null = null;

  for (const vendorType of memberVendorTypes) {
    const level = trekMaxDifficulty(vendorType);

    if (level && (!best || DIFFICULTY_RANK[level] > DIFFICULTY_RANK[best.maxDifficulty])) {
      best = { maxDifficulty: level, vendorType: vendorType! };
    }
  }

  return best;
};

export const reaches = (maxDifficulty: Difficulty, difficulty: Difficulty) =>
  DIFFICULTY_RANK[difficulty] <= DIFFICULTY_RANK[maxDifficulty];
