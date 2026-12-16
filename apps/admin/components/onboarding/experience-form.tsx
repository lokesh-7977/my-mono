"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { RotateCcw } from "lucide-react";
import { cn } from "@repo/ui/lib/utils";
import { Button } from "@repo/ui/components/button";
import TrekkerIcon from "@/components/icons/trekker-icon";
import ImagePlusIcon from "@/components/icons/image-plus-icon";
import FormInput from "@/components/shared/form-input";
import FormMultiSelect from "@/components/shared/form-multi-select";
import FormTextArea from "@/components/shared/form-textarea";
import FormLabel from "@/components/shared/form-label";
import { FormField } from "@/components/shared/form-field";
import { toastFormErrors } from "@/lib/toast-form-errors";
import { ImageUploadGrid } from "@/components/shared/image-upload-grid";
import { useIndianStates } from "@/api/location/location.services";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { DESCRIPTION_MAX, MAX_PHOTOS, experienceSchema, type ExperienceValues } from "./experience.schema";
import type { RoleOption } from "./onboarding-roles";

interface ExperienceFormProps {
    /** id of the <form>, so buttons outside it (the wizard footer) can submit it. */
    formId: string;
    defaultValues: ExperienceValues;
    /** Called with valid values only. */
    onSubmit: (values: ExperienceValues) => void;
    /** The role picked on the previous step, shown as a reminder. */
    role?: RoleOption;
    /** Back to the Role step. */
    onChangeRole: () => void;
}

export default function ExperienceForm({ formId, defaultValues, onSubmit, role, onChangeRole }: ExperienceFormProps) {
    const { control, handleSubmit } = useForm<ExperienceValues>({
        resolver: zodResolver(experienceSchema),
        defaultValues,
        mode: "onTouched",
    });
    // Searched on the server, 20 at a time; more load as the list scrolls.
    const [regionSearch, setRegionSearch] = useState("");
    const states = useIndianStates(useDebouncedValue(regionSearch.trim()));
    // Stored as text on the vendor profile, so the option value is the name (and saved chips label themselves).
    const regionOptions = (states.data ?? []).map((state) => ({ value: state.name, label: state.name }));

    return (
        <form id={formId} onSubmit={handleSubmit(onSubmit, toastFormErrors)} noValidate>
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
                            remote={{ onSearchChange: setRegionSearch, hasMore: states.hasNextPage, onLoadMore: states.fetchNextPage, loadingMore: states.isFetchingNextPage }}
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
