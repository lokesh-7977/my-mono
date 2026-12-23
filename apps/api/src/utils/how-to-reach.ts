import { parse as parseJson } from "secure-json-parse";
/**
 * MasterTrek.howToReach is a list of transport options
 * (how-to-reach-data-structure-checklist.md, option A). These helpers turn the
 * older shapes into that list for the one-off migration.
 */

export type TransportOption = {
  mode: string;
  description: string;
};

type RawEntry = { term?: unknown; desc?: unknown };

/** `how_to_reach` from packages/database/trek-raw-data/*.json: a JSON string (or array) of {term, desc}. */
export const fromRawTrekData = (raw: unknown): TransportOption[] => {
  let entries: unknown = raw;

  if (typeof raw === "string") {
    try {
      entries = parseJson(raw);
    } catch {
      return [];
    }
  }

  if (!Array.isArray(entries)) {
    return [];
  }

  return (entries as RawEntry[]).flatMap((entry) => {
    const mode = typeof entry?.term === "string" ? entry.term.trim() : "";
    const description = typeof entry?.desc === "string" ? entry.desc.trim() : "";

    return mode && description ? [{ mode, description }] : [];
  });
};

/** The old single free-text value, kept as one option so nothing is lost. */
export const fromLegacyString = (value: string | null | undefined): TransportOption[] => {
  const description = value?.trim();

  return description ? [{ mode: "How to reach", description }] : [];
};
