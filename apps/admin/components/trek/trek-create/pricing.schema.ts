import { z } from "zod";
import type { PackageDraft, Participants, UpdatePackageInclusionsInput } from "@/api/package/package.types";

const GROUP_SIZE_MAX = 500;
/** The oldest a child can be. */
const CHILD_AGE_LIMIT = 18;
/** What the ages start from. */
const DEFAULT_MIN_CHILD_AGE = 5;
const DEFAULT_MAX_CHILD_AGE = 18;

const ageText = z
  .string()
  .trim()
  .refine((value) => !value || (/^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= CHILD_AGE_LIMIT), `Enter an age from 1 to ${CHILD_AGE_LIMIT}`);

/** How children pay. With adults only there is just one price. */
export type PriceMode = "SAME" | "SPLIT" | "CHILDREN_FREE";

const priceText = z
  .string()
  .trim()
  .refine((value) => !value || (Number(value) > 0 && /^\d+(\.\d{0,2})?$/.test(value)), "Enter a price above 0, with at most 2 decimals");

/**
 * Pricing step, as typed. Prices and group size are estimates that prefill each departure, so they can
 * stay empty unless children pay differently. */
const fields = z.object({
  participants: z.enum(["ADULTS_ONLY", "ADULTS_AND_CHILDREN", "ALL_AGES"]),
  /** Years, both included; asked for "Adults and children" only. Anyone older is an adult. */
  minChildAge: ageText,
  maxChildAge: ageText,
  priceMode: z.enum(["SAME", "SPLIT", "CHILDREN_FREE"]),
  /** Rupees: for everyone, or for adults. */
  price: priceText,
  childPrice: priceText,
  groupSize: z
    .string()
    .trim()
    .refine((value) => !value || (/^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= GROUP_SIZE_MAX), `Enter a whole number from 1 to ${GROUP_SIZE_MAX}`),
});

export type PricingValues = z.infer<typeof fields>;

/** The price mode that counts: with adults only, whatever was picked before doesn't. */
export const priceModeOf = ({ participants, priceMode }: Pick<PricingValues, "participants" | "priceMode">): PriceMode => (participants === "ADULTS_ONLY" ? "SAME" : priceMode);

/** Save Draft: what is typed must be valid. Separate child prices need their amounts, or the choice would be lost: it is stored as those amounts. */
export const pricingDraftSchema = fields.superRefine((values, ctx) => {
  const { participants, minChildAge, maxChildAge } = values;
  if (participants === "ADULTS_AND_CHILDREN" && minChildAge && maxChildAge && Number(minChildAge) > Number(maxChildAge)) {
    ctx.addIssue({ code: "custom", path: ["maxChildAge"], message: "It can't be lower than the minimum age" });
  }
  const mode = priceModeOf(values);
  if (mode !== "SAME" && !values.price) ctx.addIssue({ code: "custom", path: ["price"], message: "Enter the adult price" });
  if (mode === "SPLIT" && !values.childPrice) ctx.addIssue({ code: "custom", path: ["childPrice"], message: "Enter the child price" });
});

/** Save and Publish: also both ages. */
export const pricingSchema = pricingDraftSchema.superRefine((values, ctx) => {
  if (values.participants !== "ADULTS_AND_CHILDREN") return;
  if (!values.minChildAge) ctx.addIssue({ code: "custom", path: ["minChildAge"], message: "Enter the youngest age you accept" });
  if (!values.maxChildAge) ctx.addIssue({ code: "custom", path: ["maxChildAge"], message: "Enter the oldest age that counts as a child" });
});

/**
 * Whether the API stores who can join, the child ages and child prices. It doesn't yet
 * (package-create-checklist.md §13). Once it returns them, the form saves them and its notice goes away.
 */
export const storesParticipants = (draft: PackageDraft | undefined) => draft?.participants !== undefined;

const asText = (value: number | null | undefined) => (value != null ? String(value) : "");

export function pricingFromDraft(draft: PackageDraft | undefined): PricingValues {
  const { defaultPrice, defaultAdultPrice, defaultChildPrice } = draft ?? {};
  return {
    participants: draft?.participants ?? "ADULTS_ONLY",
    minChildAge: String(draft?.minChildAge ?? DEFAULT_MIN_CHILD_AGE),
    maxChildAge: String(draft?.maxChildAge ?? DEFAULT_MAX_CHILD_AGE),
    priceMode: defaultChildPrice === 0 ? "CHILDREN_FREE" : defaultChildPrice != null ? "SPLIT" : "SAME",
    price: asText(defaultAdultPrice ?? defaultPrice),
    childPrice: defaultChildPrice ? String(defaultChildPrice) : "",
    groupSize: asText(draft?.defaultGroupSize),
  };
}

const numberOrNull = (value: string) => (value.trim() ? Number(value) : null);

/**
 * Form values → PATCH /inclusions, which also takes these fields. As on a departure, a package has one
 * price, or an adult and a child price. `stored`: see storesParticipants; without it only the price
 * (the adults' one) and the group size are sent.
 */
export function toPricingInput(values: PricingValues, stored: boolean): UpdatePackageInclusionsInput {
  const price = numberOrNull(values.price);
  const defaultGroupSize = numberOrNull(values.groupSize);
  if (!stored) return { defaultPrice: price, defaultGroupSize };

  const withAges = values.participants === "ADULTS_AND_CHILDREN";
  const mode = priceModeOf(values);
  const childPrice = mode === "CHILDREN_FREE" ? 0 : numberOrNull(values.childPrice);
  const split = mode !== "SAME";
  return {
    participants: values.participants satisfies Participants,
    minChildAge: withAges ? numberOrNull(values.minChildAge) : null,
    maxChildAge: withAges ? numberOrNull(values.maxChildAge) : null,
    defaultPrice: split ? null : price,
    defaultAdultPrice: split ? price : null,
    defaultChildPrice: split ? childPrice : null,
    defaultGroupSize,
  };
}
