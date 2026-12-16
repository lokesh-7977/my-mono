"use client";

import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { PlusCircle, Trash2 } from "lucide-react";
import { Button } from "@repo/ui/components/button";
import FormInput from "@/components/shared/form-input";
import FormLabel from "@/components/shared/form-label";
import FormSelect from "@/components/shared/form-select";
import FormDateInput from "@/components/shared/form-date-input";
import FormSelectOrInput from "@/components/shared/form-select-or-input";
import type { VendorType } from "@/api/onboarding/onboarding.types";
import { FormField } from "@/components/shared/form-field";
import { toastFormErrors } from "@/lib/toast-form-errors";
import { DocumentUpload } from "@/components/shared/document-upload";
import { certificateSchema, newDocument, type CertificateValues } from "./certificate.schema";
import {
    DOCUMENT_SETTINGS,
    addableTypeOptions,
    allTypeOptions,
    authorityIn,
    isRequirement,
    issueYearOptions,
    issuerFieldFor,
    nameFieldFor,
    fixedName,
    requiredTitle,
    type NameOption,
} from "./certificate.config";

// Every rule (required blocks, name lists, issuers) comes from certificate.config.ts.
const YEAR_OPTIONS = issueYearOptions();
const ALL_TYPE_OPTIONS = allTypeOptions();
const ADDABLE_TYPE_OPTIONS = addableTypeOptions();

interface CertificateFormProps {
    /** id of the <form>, so buttons outside it (the wizard footer) can submit it. */
    formId: string;
    defaultValues: CertificateValues;
    /** Called with valid values only. */
    onSubmit: (values: CertificateValues) => void;
    /** The vendor's role: decides suggested names on extra documents. */
    role?: VendorType;
}

export default function CertificateForm({ formId, defaultValues, onSubmit, role }: CertificateFormProps) {
    const { control, handleSubmit, setValue } = useForm<CertificateValues>({
        resolver: zodResolver(certificateSchema),
        defaultValues,
        mode: "onTouched",
    });
    const { fields, append, remove } = useFieldArray({ control, name: "documents", keyName: "key" });
    const documents = useWatch({ control, name: "documents" });
    /** Required blocks come first, so extra cards are numbered after them. */
    const requiredCount = documents.filter((doc) => isRequirement(doc.requirement)).length;

    /** Set the name; a listed name with a fixed issuer (UIDAI, IMF…) fills it in, and leaving one clears it for typing. */
    const pickName = (index: number, options: readonly NameOption[], previous: string, name: string) => {
        // Clearing it (picking "Other", or back to the list) is not an answer yet: don't flag it as missing.
        const answered = name !== "";
        setValue(`documents.${index}.name`, name, { shouldValidate: answered, shouldTouch: answered });
        const authority = authorityIn(options, name);
        if (authority !== undefined || authorityIn(options, previous) !== undefined) {
            setValue(`documents.${index}.issuingAuthority`, authority ?? "", { shouldValidate: authority !== undefined });
        }
    };

    return (
        <form id={formId} onSubmit={handleSubmit(onSubmit, toastFormErrors)} noValidate>
            <div className="space-y-5">
                {fields.map((field, index) => {
                    const doc = documents[index];
                    const requirement = doc && isRequirement(doc.requirement) ? doc.requirement : null;
                    const nameField = nameFieldFor(requirement, doc?.docType ?? "", role);
                    const nameOptions = nameField.options;
                    // Names another card already uses are hidden, so the same certificate isn't added twice (this card keeps its own).
                    const usedElsewhere = new Set(DOCUMENT_SETTINGS.hideUsedNames ? documents.filter((_, i) => i !== index).map((other) => other.name) : []);
                    const selectOptions = nameOptions.filter(({ value }) => !usedElsewhere.has(value)).map(({ value, label }) => ({ value, label }));
                    const issuerField = issuerFieldFor(requirement, nameOptions, doc?.name ?? "");
                    return (
                        <div key={field.key} className="space-y-1.5 rounded-xl border border-border p-4">
                            <div className="mb-3 flex w-full items-center justify-between">
                                <h5 className="truncate text-lg font-semibold">
                                    {/* The type is in the select below; extra cards are told apart by name, or by number until named. */}
                                    {requirement ? requiredTitle(requirement) : doc?.name.trim() || `Additional Document ${index - requiredCount + 1}`}
                                </h5>
                                {requirement ? (
                                    <span className="ml-auto rounded-full bg-primary px-2.5 py-px text-xs font-medium text-white">Required</span>
                                ) : (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon-sm"
                                        aria-label={`Remove document ${index + 1}`}
                                        onClick={() => remove(index)}
                                        className="ml-auto cursor-pointer text-danger-red transition-colors hover:text-red-600"
                                    >
                                        <Trash2 />
                                    </Button>
                                )}
                            </div>

                            <div className="grid grid-cols-1 gap-x-4 md:grid-cols-2">
                                <FormField control={control} name={`documents.${index}.docType`}>
                                    {(f) => (
                                        <FormSelect
                                            label="Document Type"
                                            placeholder="Select document type"
                                            options={requirement ? ALL_TYPE_OPTIONS : ADDABLE_TYPE_OPTIONS}
                                            disabled={requirement !== null}
                                            required
                                            {...f}
                                        />
                                    )}
                                </FormField>
                                <FormField control={control} name={`documents.${index}.name`}>
                                    {(f) =>
                                        nameField.kind === "select" ? (
                                            <FormSelect
                                                label="Document Name"
                                                placeholder={nameField.placeholder}
                                                options={selectOptions}
                                                // A block with a single listed name (BMC, AMC…) is filled in and locked.
                                                disabled={requirement !== null && fixedName(requirement) !== ""}
                                                required
                                                value={f.value}
                                                error={f.error}
                                                onChange={(name) => pickName(index, nameOptions, f.value, name)}
                                            />
                                        ) : nameField.kind === "hybrid" ? (
                                            <FormSelectOrInput
                                                label="Document Name"
                                                placeholder={nameField.placeholder}
                                                inputPlaceholder={nameField.otherPlaceholder}
                                                options={selectOptions}
                                                maxLength={DOCUMENT_SETTINGS.nameMaxLength}
                                                required
                                                value={f.value}
                                                error={f.error}
                                                onChange={(name) => pickName(index, nameOptions, f.value, name)}
                                            />
                                        ) : (
                                            <FormInput label="Document Name" placeholder={nameField.placeholder} maxLength={DOCUMENT_SETTINGS.nameMaxLength} required {...f} />
                                        )
                                    }
                                </FormField>
                            </div>

                            <div className="grid grid-cols-1 gap-x-4 md:grid-cols-[1.4fr_0.8fr_1fr]">
                                <FormField control={control} name={`documents.${index}.issuingAuthority`}>
                                    {(f) => (
                                        <FormInput
                                            label="Issuing Authority"
                                            placeholder={issuerField.placeholder}
                                            maxLength={DOCUMENT_SETTINGS.issuerMaxLength}
                                            readOnly={issuerField.readOnly}
                                            required
                                            {...f}
                                        />
                                    )}
                                </FormField>
                                <FormField control={control} name={`documents.${index}.issueYear`}>
                                    {(f) => <FormSelect label="Year of Issue" placeholder="Select year" options={YEAR_OPTIONS} required {...f} />}
                                </FormField>
                                <FormField control={control} name={`documents.${index}.expiryDate`}>
                                    {(f) => <FormDateInput label="Expiry Date" placeholder="No expiry" {...f} />}
                                </FormField>
                            </div>

                            <div className="space-y-2">
                                <FormLabel label="Upload Document" required />
                                <FormField control={control} name={`documents.${index}.file`}>
                                    {(f) => <DocumentUpload purpose={DOCUMENT_SETTINGS.uploadPurpose} {...f} />}
                                </FormField>
                            </div>
                        </div>
                    );
                })}

                <div className="mt-2 flex justify-end">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => append(newDocument())}
                        className="flex h-10! cursor-pointer items-center gap-2 border-primary bg-primary/10 px-4 text-sm! font-semibold text-primary transition-colors hover:bg-primary hover:text-white"
                    >
                        <PlusCircle className="size-4" />
                        Add Document
                    </Button>
                </div>
            </div>
        </form>
    );
}
