"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { RotateCcw, TriangleAlert } from "lucide-react";
import { cn } from "@repo/ui/lib/utils";
import { Button } from "@repo/ui/components/button";
import TrekkerIcon from "@/components/icons/trekker-icon";
import ImagePlusIcon from "@/components/icons/image-plus-icon";
import FormInput from "@/components/shared/form-input";
import FormMultiSelect from "@/components/shared/form-multi-select";
import FormTextArea from "@/components/shared/form-textarea";
import FormLabel from "@/components/shared/form-label";
import { FormField } from "@/components/shared/form-field";
import { ImageUploadGrid } from "@/components/shared/image-upload-grid";
import { useIndianStates } from "@/api/location/location.services";
import { DESCRIPTION_MAX, MAX_PHOTOS, experienceSchema, type ExperienceValues } from "./experience.schema";
import type { RoleOption } from "./onboarding-roles";

interface ExperienceStepProps {
    /** id of the <form>, so buttons outside it (the wizard footer) can submit it. */
    formId: string;
    defaultValues: ExperienceValues;
    /** Called with valid values only. */
    onSubmit: (values: ExperienceValues) => void;
    /** The role picked on the previous step, shown as a reminder. */
    role?: RoleOption;
    /** Back to the Role step. */
    onChangeRole: () => void;
    /** Shown under the role card when the saved role may differ from it. */
    roleNotice?: string;
}

export default function ExperienceStep({ formId, defaultValues, onSubmit, role, onChangeRole, roleNotice }: ExperienceStepProps) {
    const { control, handleSubmit } = useForm<ExperienceValues>({
        resolver: zodResolver(experienceSchema),
        defaultValues,
        mode: "onTouched",
    });
    const states = useIndianStates();
    // Stored as text on the vendor profile, so the option value is the name.
    const regionOptions = (states.data ?? []).map((state) => ({ value: state.name, label: state.name }));

    return (
        <form id={formId} onSubmit={handleSubmit(onSubmit)} noValidate>
            {role && (
                <div className="relative flex h-auto flex-col rounded-2xl border border-primary/50 bg-primary/10 p-4">
                    <div className="mb-4 flex items-center justify-between">
                        <div className="flex size-10 shrink-0 items-center justify-center rounded-[9px] bg-primary-900 text-white">
                            <TrekkerIcon size={21} />
                        </div>
                        <Button type="button" variant="secondary" onClick={onChangeRole} className="cursor-pointer rounded-xl border border-border bg-[#F0F0F080]">
                            <RotateCcw />
                            Change
                        </Button>
                    </div>
                    <h4 className="mb-2 text-base font-bold text-primary">{role.title}</h4>
                    <p className="mb-4 text-xs font-medium leading-relaxed text-foreground">{role.description}</p>
                    <div className="mb-1 flex flex-wrap gap-2">
                        {role.tags.map((tag) => (
                            <span key={tag} className={cn("rounded-md px-2 py-1 text-xs font-medium", "bg-primary-soft text-primary-600")}>
                                {tag}
                            </span>
                        ))}
                    </div>
                    {roleNotice && (
                        <p role="status" className="mt-4 flex gap-2 rounded-xl border border-warn-orange bg-warn-orange/10 p-3 text-xs font-semibold text-foreground">
                            <TriangleAlert className="mt-0.5 size-3.5 shrink-0 text-warn-orange" />
                            {roleNotice}
                        </p>
                    )}
                </div>
            )}

            <div className="space-y-1.5 pt-5">
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                    <FormField control={control} name="experienceYears">
                        {(field) => <FormInput label="Years of experience" placeholder="Ex: 5" type="number" maxLength={2} required {...field} />}
                    </FormField>
                    <FormField control={control} name="treksLed">
                        {(field) => <FormInput label="Events Led/Organized" placeholder="Ex: 5 (Approx. count)" type="number" maxLength={5} required {...field} />}
                    </FormField>
                </div>

                <FormField control={control} name="regionsWorkedIn">
                    {({ value, onChange, error }) => (
                        <FormMultiSelect
                            label="Region you've worked in"
                            placeholder={states.isError ? "Couldn't load regions" : "Select regions"}
                            options={regionOptions}
                            required
                            values={value}
                            onChange={onChange}
                            error={error}
                        />
                    )}
                </FormField>

                <FormField control={control} name="description">
                    {(field) => (
                        <FormTextArea
                            label="Briefly describe your most recent adventure"
                            placeholder="Briefly describe your most recent adventure..."
                            maxLength={DESCRIPTION_MAX}
                            inputClassName="min-h-50 h-50 max-h-[600px] bg-surface"
                            required
                            {...field}
                        />
                    )}
                </FormField>

                <div className="space-y-2">
                    <FormLabel label="Photos of your adventure" required />
                    <FormField control={control} name="imageUrls">
                        {(field) => <ImageUploadGrid purpose="EXPERIENCE_PROOF" maxFiles={MAX_PHOTOS} headerIcon={ImagePlusIcon} {...field} />}
                    </FormField>
                </div>
            </div>
        </form>
    );
}
