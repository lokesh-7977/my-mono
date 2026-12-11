/**
 * Array-of-ancestors pattern for Location (location-lookup-checklist.md §5):
 * every row stores `ancestorIds` (ids from the root down to its parent, not
 * itself) and `depth` (= ancestorIds.length). Pure helpers, so seeds, scripts
 * and services compute the same values.
 */

export type AncestryNode = { id: string; parentId: string | null };
export type Ancestry = { ancestorIds: string[]; depth: number };
export type StoredAncestry = { ancestorIds: string[]; depth: number | null };

/** Guards against cycles and runaway chains in bad data. */
export const MAX_LOCATION_DEPTH = 10;

/** ancestorIds/depth of a child, from its parent's stored values. */
export const childAncestry = (parent: { id: string; ancestorIds: string[] } | null): Ancestry => {
  const ancestorIds = parent ? [...parent.ancestorIds, parent.id] : [];
  return { ancestorIds, depth: ancestorIds.length };
};

/**
 * ancestorIds/depth for every row, walking parentId inside `rows` only. A
 * parent missing from `rows` ends the chain there; a cycle stops at the
 * first repeated id.
 */
export const computeAncestry = (rows: AncestryNode[]): Map<string, Ancestry> => {
  const parentOf = new Map(rows.map((row) => [row.id, row.parentId]));
  const result = new Map<string, Ancestry>();

  for (const row of rows) {
    const chain: string[] = [];
    const seen = new Set([row.id]);
    let next = row.parentId;

    while (next && parentOf.has(next) && !seen.has(next) && chain.length < MAX_LOCATION_DEPTH) {
      seen.add(next);
      chain.push(next);
      next = parentOf.get(next) ?? null;
    }

    const ancestorIds = chain.reverse();
    result.set(row.id, { ancestorIds, depth: ancestorIds.length });
  }

  return result;
};

/** True when the stored values differ from the computed ones. */
export const ancestryChanged = (stored: StoredAncestry, computed: Ancestry): boolean =>
  stored.depth !== computed.depth ||
  stored.ancestorIds.length !== computed.ancestorIds.length ||
  stored.ancestorIds.some((id, i) => id !== computed.ancestorIds[i]);
