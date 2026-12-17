import { z } from "zod";
import type { PackageDraft, UpdatePackageInclusionsInput } from "@/api/package/package.types";

const GROUP_SIZE_MAX = 500;

/**
 * Pricing step, as typed: estimates that prefill each departure. Nothing is required, as a
 * package can be published without them.
 */
export const pricingSchema = z.object({
  /** Rupees per trekker. */
  defaultPrice: z
    .string()
    .trim()
    .refine((value) => !value || (Number(value) > 0 && /^\d+(\.\d{0,2})?$/.test(value)), "Enter a price above 0, with at most 2 decimals"),
  defaultGroupSize: z
    .string()
    .trim()
    .refine((value) => !value || (/^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= GROUP_SIZE_MAX), `Enter a whole number from 1 to ${GROUP_SIZE_MAX}`),
});

export type PricingValues = z.infer<typeof pricingSchema>;

export const pricingFromDraft = (draft: PackageDraft | undefined): PricingValues => ({
  defaultPrice: draft?.defaultPrice != null ? String(draft.defaultPrice) : "",
  defaultGroupSize: draft?.defaultGroupSize != null ? String(draft.defaultGroupSize) : "",
});

const numberOrNull = (value: string) => (value.trim() ? Number(value) : null);

/** Form values → PATCH /inclusions, which also takes these fields. */
export const toPricingInput = (values: PricingValues): UpdatePackageInclusionsInput => ({
  defaultPrice: numberOrNull(values.defaultPrice),
  defaultGroupSize: numberOrNull(values.defaultGroupSize),
});
