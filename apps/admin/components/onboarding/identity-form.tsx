"use client";

import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { LockKeyhole } from "lucide-react";
import { Checkbox } from "@repo/ui/components/checkbox";
import FormInput from "@/components/shared/form-input";
import { FormCombobox } from "@/components/shared/form-combobox";
import { useIndianStates } from "@/api/location/location.services";
import { useLanguages } from "@/api/language/language.services";
import { useOnboardingProfile } from "@/api/onboarding/onboarding.services";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import FormTextArea from "@/components/shared/form-textarea";
import FormMultiSelect from "@/components/shared/form-multi-select";
import { FormField } from "@/components/shared/form-field";
import { toastFormErrors } from "@/lib/toast-form-errors";
import { PhoneInput } from "@/components/shared/phone-input";
import { AvatarUpload } from "@/components/shared/avatar-upload";
import { ADDRESS_MAX, identitySchema, type IdentityValues } from "./identity.schema";


/** Indian mobile numbers only for now; set to false to let vendors pick any country. */
const LOCK_PHONE_COUNTRY = true;

interface IdentityFormProps {
    /** id of the <form>, so buttons outside it (the wizard footer) can submit it. */
    formId: string;
    defaultValues: IdentityValues;
    /** Called with valid values only. */
    onSubmit: (values: IdentityValues) => void;
}

export default function IdentityForm({ formId, defaultValues, onSubmit }: IdentityFormProps) {
    const { control, handleSubmit } = useForm<IdentityValues>({
        resolver: zodResolver(identitySchema),
        defaultValues,
        mode: "onTouched",
    });
    const sameAddress = useWatch({ control, name: "permanentSameAsCurrent" });
    // Searched on the server, 20 at a time; more load as the list scrolls.
    const [stateSearch, setStateSearch] = useState("");
    const states = useIndianStates(useDebouncedValue(stateSearch.trim()));
    // The API stores a location id and derives state and country from it.
    const stateOptions = (states.data ?? []).map((state) => ({ value: state.id, label: state.name }));
    // The saved state may sit on a later page: name it from the saved profile (already cached by the step).
    const savedState = useOnboardingProfile().data?.location?.chain.find((place) => place.type === "STATE")?.name;
    // Managed by staff (GET /api/language); the profile stores the codes.
    const languages = useLanguages();
    const languageOptions = (languages.data ?? []).map((language) => ({ value: language.code, label: language.name }));

    return (
        <form id={formId} onSubmit={handleSubmit(onSubmit, toastFormErrors)} noValidate>
            <div className="border-b border-border pb-6">
                <FormField control={control} name="avatarUrl">
                    {(field) => (
                        <AvatarUpload
                            title="Profile Photo"
                            description="Upload a clear photo of yourself. This builds trust with travelers."
                            required
                            {...field}
                        />
                    )}
                </FormField>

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
                        {(field) => <PhoneInput label="Mobile Number" placeholder="Mobile number" lockCountry={LOCK_PHONE_COUNTRY} required {...field} />}
                    </FormField>
                    <FormField control={control} name="email">
                        {(field) => <FormInput label="Email" placeholder="Email" readOnly {...field} />}
                    </FormField>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <FormField control={control} name="locationId">
                        {(field) => (
                            <FormCombobox
                                label="Region / State"
                                placeholder={states.isError ? "Couldn't load regions" : "Select a region"}
                                searchPlaceholder="Search state or union territory…"
                                emptyMessage="Only states and union territories are listed. For a district or town (e.g. Kullu), pick its state."
                                options={stateOptions}
                                loading={states.isPending}
                                remote={{ onSearchChange: setStateSearch, hasMore: states.hasNextPage, onLoadMore: states.fetchNextPage, loadingMore: states.isFetchingNextPage }}
                                selectedLabel={savedState}
                                required
                                {...field}
                            />
                        )}
                    </FormField>
                    <FormField control={control} name="languages">
                        {({ value, onChange, error }) => (
                            <FormMultiSelect
                                label="Languages spoken"
                                placeholder={languages.isError ? "Couldn't load languages" : languages.isPending ? "Loading languages…" : "Languages spoken"}
                                options={languageOptions}
                                required values={value} onChange={onChange} error={error} />
                        )}
                    </FormField>
                </div>

                <FormField control={control} name="address">
                    {(field) => (
                        <FormTextArea
                            label="Current Address"
                            placeholder="Your current address where you live..."
                            maxLength={ADDRESS_MAX}
                            inputClassName="h-32.5 resize-none bg-surface"
                            required
                            {...field}
                        />
                    )}
                </FormField>

                <FormField control={control} name="permanentSameAsCurrent">
                    {({ value, onChange }) => (
                        <div className="flex items-center gap-2 pb-3">
                            <Checkbox checked={value} onCheckedChange={(checked) => onChange(checked === true)} id="permanentSameAsCurrent" className="cursor-pointer bg-surface" />
                            <label htmlFor="permanentSameAsCurrent" className="cursor-pointer">Permanent address is the same as my current address</label>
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
                                inputClassName="h-32.5 resize-none bg-surface"
                                required
                                {...field}
                            />
                        )}
                    </FormField>
                )}
            </div>

            <div className="w-full text-xs font-semibold rounded-xl p-4 border border-warn-orange bg-warn-orange/10">
                <LockKeyhole className="size-3.5 inline mr-2 mb-0.5 shrink-0" />
                Your data is securely stored and encrypted. We only share your contact details with confirmed trekkers for coordination purposes.
            </div>
        </form>
    );
}
