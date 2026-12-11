"use client";

import { useCreatePackage } from "@/api/package/package.services";
import TrekSelectStep, { type TrekItems } from "../trek-select-step";

interface SelectTrekStepProps {
    /** The draft already created in this visit, if any, and its trek. */
    draft: { id: string; trekId: string } | null;
    onReady: (draftId: string, trek: TrekItems) => void;
}

/**
 * Select Trek: creates the draft package (POST /api/package) on the chosen trek. Coming back and
 * keeping the same trek reuses the draft; picking another trek starts a new one.
 */
export default function SelectTrekStep({ draft, onReady }: SelectTrekStepProps) {
    const create = useCreatePackage();

    const confirm = async (trek: TrekItems) => {
        if (draft && draft.trekId === trek.id) return onReady(draft.id, trek);
        try {
            const created = await create.mutateAsync(trek.id);
            onReady(created.id, trek);
        } catch {
            // Shown from create.error.
        }
    };

    return <TrekSelectStep onConfirm={confirm} confirming={create.isPending} confirmError={create.error?.message ?? null} />;
}
