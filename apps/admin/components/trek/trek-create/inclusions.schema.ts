import { z } from "zod";
import type { PackageDraft, UpdatePackageInclusionsInput } from "@/api/package/package.types";

export const ITEM_MAX = 200;
export const FITNESS_MAX = 1000;

const text = (message: string) => z.string().trim().max(ITEM_MAX, `Keep it under ${ITEM_MAX} characters`).min(1, message);

/** Inclusions step: what the vendor types. Empty rows are dropped on save, not flagged. */
export const inclusionsSchema = z.object({
  /** One list for both: ✓ included, ✗ excluded (the API keeps them as two lists). */
  inclusions: z
    .array(z.object({ id: z.string(), text: z.string(), status: z.enum(["yes", "no"]) }))
    .refine((rows) => rows.some((row) => row.text.trim()), "Add at least one thing that is included or excluded")
    .refine((rows) => rows.every((row) => row.text.trim().length <= ITEM_MAX), `Keep each item under ${ITEM_MAX} characters`),
  packingList: z
    .array(z.object({ id: z.string(), text: z.string() }))
    .refine((rows) => rows.some((row) => row.text.trim()), "Add at least one thing to carry")
    .refine((rows) => rows.every((row) => row.text.trim().length <= ITEM_MAX), `Keep each item under ${ITEM_MAX} characters`),
  fitness: text("Describe the fitness and experience needed").max(FITNESS_MAX, `Keep it under ${FITNESS_MAX} characters`),
  /** Estimates that will prefill each departure. Not saved yet: the API has no field (package-create-checklist.md §3). */
  defaultPrice: z.string(),
  defaultGroupSize: z.string(),
});

export type InclusionsValues = z.infer<typeof inclusionsSchema>;
export type InclusionRowValue = InclusionsValues["inclusions"][number];
export type PackingRowValue = InclusionsValues["packingList"][number];

export const newInclusionRow = (): InclusionRowValue => ({ id: crypto.randomUUID(), text: "", status: "yes" });
export const newPackingRow = (): PackingRowValue => ({ id: crypto.randomUUID(), text: "" });

/** The form's starting values from the draft (what this visit saved), with one empty row to type into. */
export function inclusionsFromDraft(draft: PackageDraft | undefined): InclusionsValues {
  const rows = [
    ...(draft?.inclusions ?? []).map((item) => ({ id: crypto.randomUUID(), text: item, status: "yes" as const })),
    ...(draft?.exclusions ?? []).map((item) => ({ id: crypto.randomUUID(), text: item, status: "no" as const })),
  ];
  const packing = (draft?.packingList ?? []).map((item) => ({ id: crypto.randomUUID(), text: item }));
  return {
    inclusions: rows.length ? rows : [newInclusionRow()],
    packingList: packing.length ? packing : [newPackingRow()],
    fitness: draft?.fitnessAndExperienceRequirement ?? "",
    defaultPrice: "",
    defaultGroupSize: "",
  };
}

/** Form values → PATCH /inclusions: rows split into included and excluded, empty rows dropped. */
export function toInclusionsInput(values: InclusionsValues): UpdatePackageInclusionsInput {
  const filled = <T extends { text: string }>(rows: T[]) => rows.filter((row) => row.text.trim());
  return {
    inclusions: filled(values.inclusions).filter((row) => row.status === "yes").map((row) => row.text.trim()),
    exclusions: filled(values.inclusions).filter((row) => row.status === "no").map((row) => row.text.trim()),
    packingList: filled(values.packingList).map((row) => row.text.trim()),
    fitnessAndExperienceRequirement: values.fitness.trim(),
  };
}

/** Whether the draft already has this step's lists (set by a save in this visit). */
export const inclusionsSaved = (draft: PackageDraft | undefined) => draft?.fitnessAndExperienceRequirement != null;
