"use client";

import { useState } from "react";
import { Button } from "@repo/ui/components/button";
import { Checkbox } from "@repo/ui/components/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@repo/ui/components/dialog";
import { Counter } from "@/components/shared/counter";
import { childAgesText, type ChildPolicy } from "@/lib/child-policy";

/** Who is going; bookings need both numbers. */
export interface Trekkers {
    adults: number;
    children: number;
}

interface TrekkersFormProps {
    trekkers: Trekkers;
    /** The most any departure can take. */
    max: number;
    policy: ChildPolicy;
    onSave: (trekkers: Trekkers) => void;
}

const LabelWithHint = ({ label, hint }: { label: string; hint: string | null }) => (
    <div>
        <p className="text-base font-bold text-foreground">{label}</p>
        {hint && <p className="text-sm text-foreground/60">{hint}</p>}
    </div>
);

/**
 * Adults, children, and a guardian's confirmation once there is a child. Starts from what was saved each time the
 * popup opens. A trek for adults only shows no children at all, and drops any that came along.
 */
function TrekkersForm({ trekkers, max, policy, onSave }: TrekkersFormProps) {
    const [draft, setDraft] = useState(policy.allowed ? trekkers : { ...trekkers, children: 0 });
    // Children already on the booking were confirmed when they were saved.
    const [confirmed, setConfirmed] = useState(trekkers.children > 0);
    const [showError, setShowError] = useState(false);
    const total = draft.adults + draft.children;

    const setChildren = (children: number) => {
        setDraft({ ...draft, children });
        // Starting again from none asks again.
        if (children === 0) setConfirmed(false);
        setShowError(false);
    };

    const save = () => {
        if (draft.children > 0 && !confirmed) return setShowError(true);
        onSave(draft);
    };

    return (
        <>
            <div className="flex flex-col gap-5 px-5 py-6">
                <Counter label="Adults" min={1} max={max - draft.children} value={draft.adults} onChange={(adults) => setDraft({ ...draft, adults })}>
                    <LabelWithHint label="Adults" hint={policy.maxAge !== null ? `${policy.maxAge + 1} years and over` : null} />
                </Counter>
                {policy.allowed && (
                    <Counter label="Children" max={max - draft.adults} value={draft.children} onChange={setChildren}>
                        <LabelWithHint label="Children" hint={childAgesText(policy)} />
                    </Counter>
                )}
                {total >= max && <p role="status" className="text-xs font-medium italic text-primary">{max} is the most any date can take.</p>}

                {draft.children > 0 && (
                    <div className="border-t border-zinc-200 pt-5">
                        <h3 id="guardian-title" className="mb-3 text-base font-bold text-foreground">Guardian confirmation</h3>
                        <label className={`flex cursor-pointer items-start justify-between gap-5 rounded-xl border p-4 text-sm leading-relaxed text-foreground ${showError ? "border-red-400" : "border-zinc-200"}`}>
                            <span>
                                I&apos;m the legal guardian of {draft.children === 1 ? "the child" : "all the children"} on this booking and will be with them throughout the trek. They meet the
                                vendor&apos;s age requirements.
                            </span>
                            <Checkbox
                                checked={confirmed}
                                onCheckedChange={(checked) => {
                                    setConfirmed(checked === true);
                                    setShowError(false);
                                }}
                                aria-invalid={showError}
                                className="mt-0.5 size-5 rounded border-zinc-400"
                            />
                        </label>
                        <p role="alert" className="mt-1.5 min-h-4 text-xs text-red-500">{showError && "Please confirm this to add children."}</p>
                    </div>
                )}
            </div>

            <div className="flex items-center justify-between border-t border-zinc-200 p-4">
                <span className="text-sm font-bold text-foreground" aria-live="polite">{total} {total === 1 ? "trekker" : "trekkers"}</span>
                <Button type="button" onClick={save} className="h-10 cursor-pointer rounded-lg px-6 font-bold">Save</Button>
            </div>
        </>
    );
}

interface EditTrekkersDialogProps extends TrekkersFormProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

/** Change who is going. Nothing changes until Save. */
export function EditTrekkersDialog({ open, onOpenChange, onSave, ...form }: EditTrekkersDialogProps) {
    const save = (trekkers: Trekkers) => {
        onSave(trekkers);
        onOpenChange(false);
    };
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="flex max-h-[90vh] max-w-[95vw] flex-col gap-0 overflow-y-auto rounded-2xl p-0 shadow-2xl sm:max-w-120">
                <div className="border-b border-zinc-200 px-5 py-4">
                    <DialogTitle className="text-lg font-bold tracking-tight text-slate-800">Edit Trekkers</DialogTitle>
                    <DialogDescription className="sr-only">Choose how many adults and children are going.</DialogDescription>
                </div>
                <TrekkersForm {...form} onSave={save} />
            </DialogContent>
        </Dialog>
    );
}
