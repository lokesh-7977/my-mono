"use client";

import { useRef } from "react";
import { CirclePlus, Trash2 } from "lucide-react";
import FormError from "./form-error";

/** One row. The id keeps its place while the vendor types; it isn't saved. */
export interface ListItem {
    id: string;
    text: string;
}

export const newListItem = (text = ""): ListItem => ({ id: crypto.randomUUID(), text });
/** Saved texts as rows, with one empty row to type into when there are none. */
export const toListItems = (texts: string[] = []): ListItem[] => (texts.length ? texts.map(newListItem) : [newListItem()]);
/** Rows as texts to save; empty rows are dropped. */
export const toTexts = (items: ListItem[]) => items.map((item) => item.text.trim()).filter(Boolean);

interface FormItemListProps {
    label: string;
    description?: string;
    placeholder?: string;
    /** Names the add button, e.g. "Add a highlight". */
    addLabel: string;
    value: ListItem[];
    onChange: (items: ListItem[]) => void;
    /** Characters per item. */
    maxLength?: number;
    /** Shown as a count; the add button stops there. */
    maxItems?: number;
    required?: boolean;
    error?: string;
}

/** A list of short texts, one per row. Enter moves to the next row, or adds one. */
export default function FormItemList({ label, description, placeholder, addLabel, value, onChange, maxLength, maxItems, required, error }: FormItemListProps) {
    const inputs = useRef<Map<string, HTMLTextAreaElement>>(new Map());
    /** The row just added, to focus once it renders. Only that one: focusing any empty row would steal the cursor while typing in another. */
    const focusId = useRef<string | null>(null);
    const full = maxItems !== undefined && value.length >= maxItems;

    const trackInput = (id: string, el: HTMLTextAreaElement | null) => {
        if (!el) return void inputs.current.delete(id);
        inputs.current.set(id, el);
        if (focusId.current === id) {
            focusId.current = null;
            el.focus();
        }
    };

    /** Add a row, or focus the empty one if there is one already. */
    const add = () => {
        const empty = value.find((item) => !item.text.trim());
        if (empty) return inputs.current.get(empty.id)?.focus();
        if (full) return;
        const item = newListItem();
        focusId.current = item.id;
        onChange([...value, item]);
    };

    return (
        <div>
            <div className="mb-4 flex items-center justify-between gap-4">
                <div>
                    <h3 className="mb-1 font-bold text-foreground">{label} {required && <span className="text-danger-red">*</span>}</h3>
                    {description && <p className="text-sm text-primary">{description}</p>}
                </div>
                <div className="flex shrink-0 items-center gap-3">
                    {maxItems !== undefined && <span className="text-xs font-medium text-slate-400">{toTexts(value).length} / {maxItems}</span>}
                    <button
                        type="button"
                        aria-label={addLabel}
                        onClick={add}
                        disabled={full && value.every((item) => item.text.trim())}
                        className="flex size-8 cursor-pointer items-center justify-center rounded-lg bg-primary text-white transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                        <CirclePlus className="size-4" />
                    </button>
                </div>
            </div>
            <div className="space-y-3 rounded-xl border border-border bg-white p-4">
                {value.map((item, index) => (
                    <div key={item.id} className="flex items-start gap-3">
                        <textarea
                            ref={(el) => trackInput(item.id, el)}
                            rows={1}
                            maxLength={maxLength}
                            value={item.text}
                            onChange={(event) => onChange(value.map((row) => (row.id === item.id ? { ...row, text: event.target.value } : row)))}
                            onKeyDown={(event) => {
                                if (event.key !== "Enter") return;
                                event.preventDefault();
                                const next = value[index + 1];
                                if (next) inputs.current.get(next.id)?.focus();
                                else add();
                            }}
                            placeholder={placeholder}
                            aria-label={`${label}, item ${index + 1}`}
                            className="field-sizing-content flex-1 resize-none overflow-hidden rounded-lg border border-border bg-surface px-4 py-2.5 text-sm leading-5.5 text-foreground transition-colors focus:border-primary focus:bg-white focus:outline-none"
                        />
                        <button
                            type="button"
                            onClick={() => onChange(value.filter((row) => row.id !== item.id))}
                            aria-label={`Remove item ${index + 1}`}
                            className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-red-100 bg-white text-red-500 transition-colors hover:bg-red-50"
                        >
                            <Trash2 className="size-4" />
                        </button>
                    </div>
                ))}
                {value.length === 0 && <p className="text-center text-sm text-foreground/50">Nothing added yet.</p>}
            </div>
            <FormError message={error} className="mt-0" />
        </div>
    );
}
