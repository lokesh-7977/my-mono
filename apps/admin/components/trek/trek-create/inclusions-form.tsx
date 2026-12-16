"use client";

import { useState, useRef } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CircleCheck, XCircle, CirclePlus, Trash2 } from "lucide-react";
import { cn } from "@repo/ui/lib/utils";
import FormInput from "@/components/shared/form-input";
import FormTextArea from "@/components/shared/form-textarea";
import FormError from "@/components/shared/form-error";
import { FormField } from "@/components/shared/form-field";
import { toastFormErrors } from "@/lib/toast-form-errors";
import { FITNESS_MAX, ITEM_MAX, inclusionsSchema, newInclusionRow, newPackingRow, type InclusionsValues } from "./inclusions.schema";

type InclusionItem = InclusionsValues["inclusions"][number];

function InclusionRow({
    item,
    onChange,
    onDelete,
    onEnter,
    inputRef
}: {
    item: InclusionItem,
    onChange: (updates: Partial<InclusionItem>) => void,
    onDelete: () => void,
    onEnter: () => void,
    inputRef: (el: HTMLTextAreaElement | null) => void
}) {
    const [isActive, setIsActive] = useState(!item.text);
    const containerRef = useRef<HTMLDivElement>(null);
    const textareaRef = useRef<HTMLTextAreaElement | null>(null);

    const handleRef = (el: HTMLTextAreaElement | null) => {
        // Auto-focus on initial mount if the item is empty
        if (el && !textareaRef.current && !item.text) {
            el.focus();
        }
        textareaRef.current = el;
        inputRef(el);
    };

    const handleBlur = (e: React.FocusEvent) => {
        if (!containerRef.current?.contains(e.relatedTarget as Node)) {
            setIsActive(false);
        }
    };

    const handleFocus = () => {
        setIsActive(true);
    };

    return (
        <div
            className="flex items-start gap-3"
            ref={containerRef}
            onBlur={handleBlur}
            onFocus={handleFocus}
            tabIndex={-1}
        >
            <div className="flex-1 -mb-1.5 relative">
                <textarea
                    ref={handleRef}
                    rows={1}
                    maxLength={ITEM_MAX}
                    value={item.text}
                    onChange={(e) => onChange({ text: e.target.value })}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                            e.preventDefault();
                            onEnter();
                        }
                    }}
                    placeholder="E.g., Accommodation, Transport, Meals..."
                    className={cn(
                        "w-full border rounded-lg px-4 py-2.5 text-sm text-foreground placeholder:text-slate-400 focus:outline-none resize-none leading-relaxed overflow-hidden field-sizing-content transition-colors",
                        (item.text || isActive) && item.status === 'yes' ? "border-magic-green" :
                            (item.text || isActive) && item.status === 'no' ? "border-red-400" :
                                "border-border"
                    )}
                />
            </div>


            <div className="flex items-center gap-1 shrink-0 border h-9.5 px-1 rounded-full">
                <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => { onChange({ status: 'yes' }); textareaRef.current?.focus(); }}
                    className={cn(
                        "flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-full font-bold text-sm transition-colors",
                        item.status === 'yes' ? "bg-magic-green w-16.5 text-white shadow-sm" :
                            item.status === 'no' ? "bg-white border border-transparent hover:bg-slate-50" :
                                "bg-white border border-border text-foreground hover:bg-slate-50"
                    )}
                >
                    <CircleCheck className={cn("w-4 h-4", item.status === 'yes' ? "text-white" : item.status === 'no' ? "text-magic-green" : "text-magic-green")} /> {item.status === "yes" && "Yes"}
                </button>
                <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => { onChange({ status: 'no' }); textareaRef.current?.focus(); }}
                    className={cn(
                        "flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-full font-bold text-sm transition-colors",
                        item.status === 'no' ? "bg-red-500 w-16.5 text-white shadow-sm" :
                            item.status === 'yes' ? "bg-white border border-transparent text-foreground hover:bg-slate-50" :
                                "bg-white border border-border text-foreground hover:bg-slate-50"
                    )}
                >
                    <XCircle className={cn("w-4 h-4", item.status === 'no' ? "" : "text-red-500")} /> {item.status === "no" && "No"}
                </button>
            </div>

            <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={onDelete}
                className="p-2.5 h-9.5 flex items-center rounded-lg bg-white border border-red-100 text-red-500 hover:bg-red-50 transition-colors shrink-0"
            >
                <Trash2 className="w-4 h-4" />
            </button>
        </div>
    );
}

function RequirementRow({
    text,
    onChange,
    onDelete,
    onEnter,
    inputRef
}: {
    id: string,
    text: string,
    onChange: (text: string) => void,
    onDelete: () => void,
    onEnter: () => void,
    inputRef: (el: HTMLTextAreaElement | null) => void
}) {
    const textareaRef = useRef<HTMLTextAreaElement | null>(null);

    const handleRef = (el: HTMLTextAreaElement | null) => {
        // Auto-focus on initial mount if the item is empty
        if (el && !textareaRef.current && !text) {
            el.focus();
        }
        textareaRef.current = el;
        inputRef(el);
    };

    return (
        <div className="flex items-start gap-3">
            <textarea
                ref={handleRef}
                rows={1}
                maxLength={ITEM_MAX}
                value={text}
                onChange={(e) => onChange(e.target.value)}
                onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                        e.preventDefault();
                        onEnter();
                    }
                }}
                placeholder="Item name (e.g. Trekking shoes, Water bottle)"
                className="flex-1 border border-border rounded-lg px-4 py-2.5 text-sm text-foreground focus:outline-none focus:border-primary resize-none leading-relaxed overflow-hidden field-sizing-content transition-colors"
            />
            <button
                type="button"
                onClick={onDelete}
                className="p-2.5 rounded-lg bg-white border border-red-100 text-red-500 hover:bg-red-50 transition-colors shrink-0"
            >
                <Trash2 className="w-4 h-4" />
            </button>
        </div>
    );
}

interface InclusionsFormProps {
    /** id of the <form>, so the footer button can submit it. */
    formId: string;
    defaultValues: InclusionsValues;
    /** Called with valid values only, and which button submitted: Save as Draft (data-intent="draft") or Save and Continue. */
    onSubmit: (values: InclusionsValues, intent: "draft" | "continue") => void;
}

/** Inclusions & requirements: what the package covers, what trekkers bring, and the fitness needed. */
export default function InclusionsForm({ formId, defaultValues, onSubmit }: InclusionsFormProps) {
    const { control, handleSubmit, setValue, formState: { errors } } = useForm<InclusionsValues>({
        resolver: zodResolver(inclusionsSchema),
        defaultValues,
        mode: "onTouched",
    });
    const inclusionRows = useFieldArray({ control, name: "inclusions", keyName: "key" });
    const packingRows = useFieldArray({ control, name: "packingList", keyName: "key" });
    const inclusions = useWatch({ control, name: "inclusions" });
    const packing = useWatch({ control, name: "packingList" });

    const inclusionRefs = useRef<Map<string, HTMLTextAreaElement>>(new Map());
    const packingRefs = useRef<Map<string, HTMLTextAreaElement>>(new Map());

    /** Add a row, or focus the empty one if there is one already. */
    const addInclusion = () => {
        const empty = inclusions.find((row) => !row.text.trim());
        if (empty) return inclusionRefs.current.get(empty.id)?.focus();
        inclusionRows.append(newInclusionRow());
    };
    const addPacking = () => {
        const empty = packing.find((row) => !row.text.trim());
        if (empty) return packingRefs.current.get(empty.id)?.focus();
        packingRows.append(newPackingRow());
    };

    return (
        <form
            id={formId}
            onSubmit={handleSubmit((values, event) => {
                const submitter = (event?.nativeEvent as SubmitEvent | undefined)?.submitter;
                onSubmit(values, submitter?.getAttribute("data-intent") === "draft" ? "draft" : "continue");
            }, toastFormErrors)}
            noValidate
        >
            <div className="mb-12">
                <h2 className="mb-2 font-bricolage-grotesque text-subheading font-bold text-foreground">Package Details</h2>
                <div className="mb-6 w-full border-b border-border/40" />

                <div className="mb-2 grid grid-cols-1 gap-5 md:grid-cols-2">
                    <FormField control={control} name="defaultPrice">
                        {(field) => <FormInput label="Base price" placeholder="Per trekker, ₹" type="number" {...field} />}
                    </FormField>
                    <FormField control={control} name="defaultGroupSize">
                        {(field) => <FormInput label="Approx. Group Size" placeholder="Trekkers per departure" type="number" {...field} />}
                    </FormField>
                </div>
                <p className="mb-6 text-xs text-foreground/60">
                    Optional estimates that prefill each new departure. Every departure still has its own price and seats.
                </p>

                <div className="mb-4 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <CircleCheck className="size-5 text-primary" />
                        <h3 className="font-bold text-foreground">What&apos;s Included or Excluded? <span className="text-danger-red">*</span></h3>
                    </div>
                    <button type="button" aria-label="Add an inclusion" onClick={addInclusion} className="flex size-8 items-center justify-center rounded-lg bg-primary text-white transition-colors hover:bg-primary/90">
                        <CirclePlus className="size-4" />
                    </button>
                </div>
                <div className="space-y-3 rounded-xl border border-border bg-white p-4">
                    {inclusionRows.fields.map((field, index) => (
                        <InclusionRow
                            key={field.key}
                            item={inclusions[index] ?? field}
                            onChange={(updates) => {
                                const row = inclusions[index] ?? field;
                                setValue(`inclusions.${index}`, { ...row, ...updates }, { shouldValidate: errors.inclusions !== undefined });
                            }}
                            onDelete={() => inclusionRows.remove(index)}
                            inputRef={(el) => {
                                if (el) inclusionRefs.current.set(field.id, el);
                                else inclusionRefs.current.delete(field.id);
                            }}
                            onEnter={() => {
                                const next = inclusions[index + 1];
                                if (next) inclusionRefs.current.get(next.id)?.focus();
                                else addInclusion();
                            }}
                        />
                    ))}
                    {inclusionRows.fields.length === 0 && <p className="text-center text-sm text-foreground/50">Nothing added yet.</p>}
                </div>
                <FormError message={errors.inclusions?.root?.message ?? errors.inclusions?.message} className="mt-0" />
            </div>

            <div>
                <h2 className="mb-2 font-bricolage-grotesque text-subheading font-bold text-foreground">Trekker Requirements</h2>
                <div className="mb-6 w-full border-b border-border/40" />

                <div className="mb-8">
                    <div className="mb-4 flex items-center justify-between">
                        <div>
                            <h3 className="mb-1 font-bold text-foreground">Things to Carry / Packing List <span className="text-danger-red">*</span></h3>
                            <p className="text-sm text-primary">Provide a comprehensive list of gear the trekker must bring.</p>
                        </div>
                        <button type="button" aria-label="Add a packing item" onClick={addPacking} className="flex size-8 items-center justify-center rounded-lg bg-primary text-white transition-colors hover:bg-primary/90">
                            <CirclePlus className="size-4" />
                        </button>
                    </div>
                    <div className="space-y-3 rounded-xl border border-border bg-white p-4">
                        {packingRows.fields.map((field, index) => (
                            <RequirementRow
                                key={field.key}
                                id={field.id}
                                text={packing[index]?.text ?? ""}
                                onChange={(text) => setValue(`packingList.${index}.text`, text, { shouldValidate: errors.packingList !== undefined })}
                                onDelete={() => packingRows.remove(index)}
                                inputRef={(el) => {
                                    if (el) packingRefs.current.set(field.id, el);
                                    else packingRefs.current.delete(field.id);
                                }}
                                onEnter={() => {
                                    const next = packing[index + 1];
                                    if (next) packingRefs.current.get(next.id)?.focus();
                                    else addPacking();
                                }}
                            />
                        ))}
                        {packingRows.fields.length === 0 && <p className="text-center text-sm text-foreground/50">Nothing added yet.</p>}
                    </div>
                    <FormError message={errors.packingList?.root?.message ?? errors.packingList?.message} className="mt-0" />
                </div>

                <FormField control={control} name="fitness">
                    {(field) => (
                        <FormTextArea
                            label="Physical Fitness & Experience Required"
                            placeholder="Describe the fitness level required. e.g., 'Participants must be able to jog 5km in 30 minutes. Previous high-altitude experience is recommended but not mandatory.'"
                            maxLength={FITNESS_MAX}
                            inputClassName="h-32 resize-none bg-secondary/10"
                            required
                            {...field}
                        />
                    )}
                </FormField>
            </div>
        </form>
    );
}
