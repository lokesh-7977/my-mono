/**
 * Location slugs for /location/{slug} pages.
 * See apps/docs/checklists/done/location/location-page-checklist.md (§2, open question 2).
 */

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const slugify = (value: string): string => {
  const slug = value
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return slug || "location";
};

export const isValidSlug = (value: string): boolean =>
  SLUG_PATTERN.test(value);

export type SlugSourceRow = {
  id: string;
  name: string;
  parentId: string | null;
  type: string;
};

/**
 * Deterministically assigns a unique slug to every row.
 * Unique names keep the bare name; clashes add the parent name, then the
 * location type, then a short id suffix, until every slug is unique.
 */
export const assignLocationSlugs = (
  rows: SlugSourceRow[],
  taken: Set<string> = new Set(),
): Map<string, string> => {
  const byId = new Map(rows.map((row) => [row.id, row]));
  const used = new Set(taken);
  const result = new Map<string, string>();

  const candidatesFor = (row: SlugSourceRow): string[] => {
    const base = slugify(row.name);
    const parent = row.parentId ? byId.get(row.parentId) : undefined;
    const withParent = parent ? `${base}-${slugify(parent.name)}` : base;
    const withType = `${withParent}-${slugify(row.type)}`;
    const idSuffix = slugify(row.id).replace(/-/g, "").slice(-8);

    return [base, withParent, withType, `${withType}-${idSuffix}`];
  };

  // Count how many rows want each bare name, so a shared name never goes to
  // whichever row happens to come first.
  const baseCounts = new Map<string, number>();
  for (const row of rows) {
    const base = slugify(row.name);
    baseCounts.set(base, (baseCounts.get(base) ?? 0) + 1);
  }

  const ordered = [...rows].sort((a, b) => a.id.localeCompare(b.id));

  // Same idea one level down: a "name-parent" pair shared by several rows
  // goes straight to the type-qualified form for all of them.
  const parentCounts = new Map<string, number>();
  const typeCounts = new Map<string, number>();
  for (const row of ordered) {
    const [, withParent, withType] = candidatesFor(row);
    parentCounts.set(withParent!, (parentCounts.get(withParent!) ?? 0) + 1);
    typeCounts.set(withType!, (typeCounts.get(withType!) ?? 0) + 1);
  }

  for (const row of ordered) {
    const [base, withParent, withType, last] = candidatesFor(row) as [string, string, string, string];

    const preferred: string[] = [];
    if (baseCounts.get(base) === 1) preferred.push(base);
    if (parentCounts.get(withParent) === 1) preferred.push(withParent);
    if (typeCounts.get(withType) === 1) preferred.push(withType);
    preferred.push(last);

    let slug = preferred.find((candidate) => !used.has(candidate));

    for (let n = 2; !slug; n++) {
      const candidate = `${last}-${n}`;
      if (!used.has(candidate)) slug = candidate;
    }

    used.add(slug);
    result.set(row.id, slug);
  }

  return result;
};
