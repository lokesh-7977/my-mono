"use client";

import type { ReactNode } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useWatch } from "react-hook-form";
import type { Participants } from "@/api/package/package.types";
import { FormField } from "@/components/shared/form-field";
import FormInput from "@/components/shared/form-input";
import FormRadioGroup, { type RadioOption } from "@/components/shared/form-radio-group";
import { priceModeOf, pricingDraftSchema, pricingSchema, type PriceMode, type PricingValues } from "./pricing.schema";
import { useDraftForm, type SubmitIntent } from "./use-draft-form";

const PARTICIPANTS: readonly RadioOption<Participants>[] = [
    { value: "ADULTS_ONLY", label: "Adults only", hint: "No children" },
    { value: "ADULTS_AND_CHILDREN", label: "Adults and children", hint: "Children of the ages you choose" },
    { value: "ALL_AGES", label: "All ages", hint: "No minimum age" },
];

const PRICE_MODES: readonly RadioOption<PriceMode>[] = [
    { value: "SAME", label: "Same price for everyone" },
    { value: "SPLIT", label: "Different prices for adults and children" },
    { value: "CHILDREN_FREE", label: "Children join for free" },
];

function Section({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section className="mb-8">
            <h2 className="mb-2 font-bricolage-grotesque text-subheading font-bold text-foreground">{title}</h2>
            <div className="mb-6 w-full border-b border-border/40" />
            {children}
        </section>
    );
}

interface PricingFormProps {
    /** id of the <form>, so the footer button can submit it. */
    formId: string;
    defaultValues: PricingValues;
    /** The API can't store who can join and child prices yet: say so once the vendor uses them. */
    childrenNotSaved: boolean;
    /** Called with valid values only; a draft may leave choices half filled. */
    onSubmit: (values: PricingValues, intent: SubmitIntent) => void;
}

/** Who can join, and the prices and group size each departure starts from. */
export default function PricingForm({ formId, defaultValues, childrenNotSaved, onSubmit }: PricingFormProps) {
    const { control, formProps } = useDraftForm<PricingValues>({
        resolver: zodResolver(pricingSchema),
        draftResolver: zodResolver(pricingDraftSchema),
        defaultValues,
        onSubmit,
    });
    const [participants, priceMode] = useWatch({ control, name: ["participants", "priceMode"] });
    const withChildren = participants !== "ADULTS_ONLY";
    const mode = priceModeOf({ participants, priceMode });

    return (
        <form id={formId} {...formProps} noValidate>
            <Section title="Guest Eligibility">
                <FormField control={control} name="participants">
                    {(field) => <FormRadioGroup label="Who can join this trek?" options={PARTICIPANTS} {...field} />}
                </FormField>
                {childrenNotSaved && withChildren && (
                    <p role="status" className="rounded-lg border border-orange-200 bg-orange-50 px-4 py-3 text-sm text-orange-800">
                        This choice, the child ages and child prices can&apos;t be saved yet: they need a server update. Only the {mode === "SAME" ? "price" : "adult price"} and
                        the group size are saved for now, and trekkers can book adults only.
                    </p>
                )}
            </Section>

            {participants === "ADULTS_AND_CHILDREN" && (
                <Section title="Child Requirements">
                    <div className="grid grid-cols-1 gap-x-5 md:grid-cols-2">
                        <FormField control={control} name="minChildAge">
                            {(field) => <FormInput label="Minimum child age" placeholder="E.g., 5" type="number" unit="yrs" required {...field} />}
                        </FormField>
                        <FormField control={control} name="maxChildAge">
                            {(field) => <FormInput label="Maximum child age" placeholder="E.g., 18" type="number" unit="yrs" required {...field} />}
                        </FormField>
                    </div>
                    <p className="text-xs text-foreground/60">Both ages are included. Anyone older counts as an adult.</p>
                </Section>
            )}

            <Section title="Pricing">
                {withChildren && (
                    <FormField control={control} name="priceMode">
                        {(field) => <FormRadioGroup label="How do children pay?" options={PRICE_MODES} {...field} />}
                    </FormField>
                )}
                <div className="grid grid-cols-1 gap-x-5 md:grid-cols-2">
                    <FormField control={control} name="price">
                        {(field) => <FormInput label={mode === "SAME" ? "Price per person (₹)" : "Adult price (₹)"} placeholder="E.g., 999" type="number" required={mode !== "SAME"} {...field} />}
                    </FormField>
                    {mode === "SPLIT" && (
                        <FormField control={control} name="childPrice">
                            {(field) => <FormInput label="Child price (₹)" placeholder="E.g., 799" type="number" required {...field} />}
                        </FormField>
                    )}
                    <FormField control={control} name="groupSize">
                        {(field) => <FormInput label="Approx. Group Size" placeholder="Trekkers per departure" type="number" {...field} />}
                    </FormField>
                </div>
                <p className="text-xs text-foreground/60">New departure dates start with these, and you can change them for each date.</p>
            </Section>
        </form>
    );
}
