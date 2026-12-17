"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { FormField } from "@/components/shared/form-field";
import FormInput from "@/components/shared/form-input";
import { pricingSchema, type PricingValues } from "./pricing.schema";
import { useDraftForm, type SubmitIntent } from "./use-draft-form";

interface PricingFormProps {
    /** id of the <form>, so the footer button can submit it. */
    formId: string;
    defaultValues: PricingValues;
    /** Called with valid values only. */
    onSubmit: (values: PricingValues, intent: SubmitIntent) => void;
}

/** The estimates each departure starts from. */
export default function PricingForm({ formId, defaultValues, onSubmit }: PricingFormProps) {
    // Nothing is required, so a draft follows the same rules.
    const resolver = zodResolver(pricingSchema);
    const { control, formProps } = useDraftForm<PricingValues>({ resolver, draftResolver: resolver, defaultValues, onSubmit });

    return (
        <form id={formId} {...formProps} noValidate>
            <div className="mb-2 grid grid-cols-1 gap-5 md:grid-cols-2">
                <FormField control={control} name="defaultPrice">
                    {(field) => <FormInput label="Base price" placeholder="Per trekker, ₹" type="number" {...field} />}
                </FormField>
                <FormField control={control} name="defaultGroupSize">
                    {(field) => <FormInput label="Approx. Group Size" placeholder="Trekkers per departure" type="number" {...field} />}
                </FormField>
            </div>
            <p className="text-xs text-foreground/60">
                Optional estimates that prefill each new departure. Every departure still has its own price and seats.
            </p>
        </form>
    );
}
