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
import { FITNESS_MAX, ITEM_MAX, inclusionsDraftSchema, inclusionsSchema, newInclusionRow, newPackingRow, type InclusionsValues } from "./inclusions.schema";

type SubmitIntent = "draft" | "continue";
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
    const [isActive, setIsActive] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);
    const textareaRef = useRef<HTMLTextAreaElement | null>(null);

    const handleRef = (el: HTMLTextAreaElement | null) => {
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
            <div className="flex-1">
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
                        "block w-full border rounded-lg bg-surface focus:bg-white px-4 py-2.5 text-sm text-foreground placeholder:text-slate-400 focus:outline-none resize-none leading-5.5 overflow-hidden field-sizing-content transition-colors",
                        (item.text || isActive) && item.status === 'yes' ? "border-magic-green" :
                            (item.text || isActive) && item.status === 'no' ? "border-red-400" :
                                "border-border"
                    )}
                />
            </div>


            <div className="flex items-center gap-1 shrink-0 border h-11 px-1 rounded-full">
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
                aria-label="Remove item"
                className="size-11 flex items-center justify-center rounded-lg bg-white border border-red-100 text-red-500 hover:bg-red-50 transition-colors shrink-0"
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
    return (
        <div className="flex items-start gap-3">
            <textarea
                ref={inputRef}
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
                className="flex-1 border border-border rounded-lg bg-surface focus:bg-white px-4 py-2.5 text-sm text-foreground focus:outline-none focus:border-primary resize-none leading-5.5 overflow-hidden field-sizing-content transition-colors"
            />
            <button
                type="button"
                onClick={onDelete}
                aria-label="Remove item"
                className="size-11 flex items-center justify-center rounded-lg bg-white border border-red-100 text-red-500 hover:bg-red-50 transition-colors shrink-0"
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
    /** Called with valid values only, and which button submitted. Save as Draft (data-intent="draft") may leave required fields empty. */
    onSubmit: (values: InclusionsValues, intent: SubmitIntent) => void;
}

/** Inclusions & requirements: what the package covers, what trekkers bring, and the fitness needed. */
export default function InclusionsForm({ formId, defaultValues, onSubmit }: InclusionsFormProps) {
    /** Which button is submitting, so the resolver knows which rules apply. */
    const intentRef = useRef<SubmitIntent>("continue");
    const { control, handleSubmit, setValue, formState: { errors } } = useForm<InclusionsValues>({
        resolver: (values, context, options) => zodResolver(intentRef.current === "draft" ? inclusionsDraftSchema : inclusionsSchema)(values, context, options),
        defaultValues,
        mode: "onTouched",
    });
    const inclusionRows = useFieldArray({ control, name: "inclusions", keyName: "key" });
    const packingRows = useFieldArray({ control, name: "packingList", keyName: "key" });
    const inclusions = useWatch({ control, name: "inclusions" });
    const packing = useWatch({ control, name: "packingList" });

    const inclusionRefs = useRef<Map<string, HTMLTextAreaElement>>(new Map());
    const packingRefs = useRef<Map<string, HTMLTextAreaElement>>(new Map());

    /** The row just added, to focus once it renders. Only that one: focusing any empty row would steal the cursor while typing in another. */
    const focusRowId = useRef<string | null>(null);
    const trackInput = (refs: Map<string, HTMLTextAreaElement>, id: string, el: HTMLTextAreaElement | null) => {
        if (!el) return void refs.delete(id);
        refs.set(id, el);
        if (focusRowId.current === id) {
            focusRowId.current = null;
            el.focus();
        }
    };

    /** Add a row, or focus the empty one if there is one already. */
    const addInclusion = () => {
        const empty = inclusions.find((row) => !row.text.trim());
        if (empty) return inclusionRefs.current.get(empty.id)?.focus();
        const row = newInclusionRow();
        focusRowId.current = row.id;
        inclusionRows.append(row);
    };
    const addPacking = () => {
        const empty = packing.find((row) => !row.text.trim());
        if (empty) return packingRefs.current.get(empty.id)?.focus();
        const row = newPackingRow();
        focusRowId.current = row.id;
        packingRows.append(row);
    };

    return (
        <form
            id={formId}
            onSubmit={(event) => {
                const intent = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("data-intent") === "draft" ? "draft" : "continue";
                intentRef.current = intent;
                void handleSubmit((values) => onSubmit(values, intent), toastFormErrors)(event);
            }}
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
                            inputRef={(el) => trackInput(inclusionRefs.current, field.id, el)}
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
                                inputRef={(el) => trackInput(packingRefs.current, field.id, el)}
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
                            inputClassName="h-32 resize-none bg-surface"
                            required
                            {...field}
                        />
                    )}
                </FormField>
            </div>
        </form>
    );
}
