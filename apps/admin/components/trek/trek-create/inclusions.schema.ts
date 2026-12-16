import { z } from "zod";
import type { PackageDraft, UpdatePackageInclusionsInput } from "@/api/package/package.types";

export const ITEM_MAX = 200;
export const FITNESS_MAX = 1000;

export const GROUP_SIZE_MAX = 500;

/** Save as Draft: nothing is required, but what is typed must be valid. Empty rows are dropped on save, not flagged. */
export const inclusionsDraftSchema = z.object({
  /** One list for both: ✓ included, ✗ excluded (the API keeps them as two lists). */
  inclusions: z
    .array(z.object({ id: z.string(), text: z.string(), status: z.enum(["yes", "no"]) }))
    .refine((rows) => rows.every((row) => row.text.trim().length <= ITEM_MAX), `Keep each item under ${ITEM_MAX} characters`),
  packingList: z
    .array(z.object({ id: z.string(), text: z.string() }))
    .refine((rows) => rows.every((row) => row.text.trim().length <= ITEM_MAX), `Keep each item under ${ITEM_MAX} characters`),
  fitness: z.string().trim().max(FITNESS_MAX, `Keep it under ${FITNESS_MAX} characters`),
  /** Optional estimates that prefill each departure, as typed. Price in rupees per trekker. */
  defaultPrice: z
    .string()
    .trim()
    .refine((value) => !value || (Number(value) > 0 && /^\d+(\.\d{0,2})?$/.test(value)), "Enter a price above 0, with at most 2 decimals"),
  defaultGroupSize: z
    .string()
    .trim()
    .refine((value) => !value || (/^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= GROUP_SIZE_MAX), `Enter a whole number from 1 to ${GROUP_SIZE_MAX}`),
});

/** Save and Publish: the same, plus everything the API requires to publish. */
export const inclusionsSchema = inclusionsDraftSchema.extend({
  inclusions: inclusionsDraftSchema.shape.inclusions.refine((rows) => rows.some((row) => row.text.trim()), "Add at least one thing that is included or excluded"),
  packingList: inclusionsDraftSchema.shape.packingList.refine((rows) => rows.some((row) => row.text.trim()), "Add at least one thing to carry"),
  fitness: inclusionsDraftSchema.shape.fitness.min(1, "Describe the fitness and experience needed"),
});

export type InclusionsValues = z.infer<typeof inclusionsSchema>;
export type InclusionRowValue = InclusionsValues["inclusions"][number];
export type PackingRowValue = InclusionsValues["packingList"][number];

export const newInclusionRow = (): InclusionRowValue => ({ id: crypto.randomUUID(), text: "", status: "yes" });
export const newPackingRow = (): PackingRowValue => ({ id: crypto.randomUUID(), text: "" });

const numberOrNull = (value: string) => (value.trim() ? Number(value) : null);

/** The form's starting values from the draft, with one empty row to type into. */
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
    defaultPrice: draft?.defaultPrice != null ? String(draft.defaultPrice) : "",
    defaultGroupSize: draft?.defaultGroupSize != null ? String(draft.defaultGroupSize) : "",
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
    defaultPrice: numberOrNull(values.defaultPrice),
    defaultGroupSize: numberOrNull(values.defaultGroupSize),
  };
}

/** Whether this step has been saved, finished or not: saving always stores the fitness text, even when blank. */
export const inclusionsSaved = (draft: PackageDraft | undefined) => draft?.fitnessAndExperienceRequirement != null;
