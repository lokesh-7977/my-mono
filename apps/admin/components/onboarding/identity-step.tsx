"use client";

import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { LockKeyhole, Plus } from "lucide-react";
import { Button } from "@repo/ui/components/button";
import { Checkbox } from "@repo/ui/components/checkbox";
import CameraPlus from "@/components/icons/camera-plus";
import FormInput from "@/components/shared/form-input";
import { FormCombobox } from "@/components/shared/form-combobox";
import { useIndianStates } from "@/api/location/location.services";
import FormTextArea from "@/components/shared/form-textarea";
import FormMultiSelect from "@/components/shared/form-multi-select";
import { FormField } from "@/components/shared/form-field";
import { PhoneInput } from "@/components/shared/phone-input";
import { ADDRESS_MAX, identitySchema, type IdentityValues } from "./identity.schema";


const LANGUAGES = [
    { label: "English", value: "en" },
    { label: "Hindi", value: "hi" },
    { label: "French", value: "fr" },
    { label: "Spanish", value: "es" },
    { label: "German", value: "de" },
    { label: "Chinese", value: "zh" },
    { label: "Japanese", value: "ja" },
    { label: "Korean", value: "ko" },
    { label: "Russian", value: "ru" },
    { label: "Italian", value: "it" },
];

interface IdentityStepProps {
    /** id of the <form>, so buttons outside it (the wizard footer) can submit it. */
    formId: string;
    defaultValues: IdentityValues;
    /** Called with valid values only. */
    onSubmit: (values: IdentityValues) => void;
}

export default function IdentityStep({ formId, defaultValues, onSubmit }: IdentityStepProps) {
    const { control, handleSubmit } = useForm<IdentityValues>({
        resolver: zodResolver(identitySchema),
        defaultValues,
        mode: "onTouched",
    });
    const sameAddress = useWatch({ control, name: "permanentSameAsCurrent" });
    const states = useIndianStates();
    // The profile API stores the state as text, so the option value is the name.
    const stateOptions = (states.data ?? []).map((state) => ({ value: state.name, label: state.name }));

    return (
        <form id={formId} onSubmit={handleSubmit(onSubmit)} noValidate>
            {/* Profile photo: wired with the upload API (presign → upload → confirm), not part of the form yet. */}
            <div className="border-b border-border pb-6 flex items-center">
                <div className="size-28 mr-5 relative">
                    <span className="size-full border-dashed border-2 border-[#8E9EAB] flex items-center justify-center bg-[#F2F2F2] rounded-full">
                        <CameraPlus className="size-8 text-[#8E9EAB]" />
                    </span>
                    <Button type="button" size={"icon-sm"} className="rounded-full absolute bottom-0 right-0.5 size-8 hover:bg-primary-300 cursor-pointer transition-all duration-200 ">
                        <Plus className="size-4 stroke-4" />
                    </Button>
                </div>
                <div>
                    <h5 className="text-lg font-semibold">Profile Photo*</h5>
                    <p className="text-sm text-foreground/50">Upload a clear photo of yourself. This builds trust with travelers.</p>
                </div>
            </div>

            <div className="pt-4 pb-3 space-y-1.5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <FormField control={control} name="firstName">
                        {(field) => <FormInput label="First Name" placeholder="First Name" required {...field} />}
                    </FormField>
                    <FormField control={control} name="lastName">
                        {(field) => <FormInput label="Last Name" placeholder="Last Name" required {...field} />}
                    </FormField>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <FormField control={control} name="phone">
                        {(field) => <PhoneInput label="Mobile Number" placeholder="Mobile number" required {...field} />}
                    </FormField>
                    <FormField control={control} name="email">
                        {(field) => <FormInput label="Email" placeholder="Email" required {...field} />}
                    </FormField>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <FormField control={control} name="state">
                        {(field) => (
                            <FormCombobox
                                label="Region / State"
                                placeholder={states.isError ? "Couldn't load regions" : "Select a region"}
                                searchPlaceholder="Search state or union territory…"
                                emptyMessage="Only states and union territories are listed. For a district or town (e.g. Kullu), pick its state."
                                options={stateOptions}
                                loading={states.isPending}
                                required
                                {...field}
                            />
                        )}
                    </FormField>
                    <FormField control={control} name="languages">
                        {({ value, onChange, error }) => (
                            <FormMultiSelect label="Languages spoken" placeholder="Languages spoken" options={LANGUAGES} required values={value} onChange={onChange} error={error} />
                        )}
                    </FormField>
                </div>

                <FormField control={control} name="address">
                    {(field) => (
                        <FormTextArea
                            label="Current Address"
                            placeholder="Your current address where you live..."
                            maxLength={ADDRESS_MAX}
                            inputClassName="h-32.5 resize-none bg-[#F6F8F6]"
                            required
                            {...field}
                        />
                    )}
                </FormField>

                <FormField control={control} name="permanentSameAsCurrent">
                    {({ value, onChange }) => (
                        <div className="flex items-center gap-2 pb-3">
                            <Checkbox checked={value} onCheckedChange={(checked) => onChange(checked === true)} id="isSame" className="cursor-pointer bg-[#F6F8F6]" />
                            <label htmlFor="isSame">Permanent Address is same as current address.</label>
                        </div>
                    )}
                </FormField>

                {!sameAddress && (
                    <FormField control={control} name="permanentAddress">
                        {(field) => (
                            <FormTextArea
                                label="Permanent Address"
                                placeholder="Your permanent address..."
                                maxLength={ADDRESS_MAX}
                                inputClassName="h-32.5 resize-none bg-[#F6F8F6]"
                                required
                                {...field}
                            />
                        )}
                    </FormField>
                )}
            </div>

            <div className="w-full text-xs font-semibold rounded-xl p-4 border border-[#EF7D00] bg-[#EF7D00]/10">
                <LockKeyhole className="size-3.5 inline mr-2 mb-0.5 shrink-0" />
                Your data is securely stored and encrypted. We only share your contact details with confirmed trekkers for coordination purposes.
            </div>
        </form>
    );
}
