"use client";

import { useCreatePackage } from "@/api/package/package.services";
import TrekSelectStep, { type TrekItems } from "../trek-select-step";

interface SelectTrekStepProps {
    /** The draft being edited, if any, and its trek. */
    draft: { id: string; trekId: string } | null;
    onReady: (draftId: string) => void;
}

/**
 * Select Trek: creates the draft package (POST /api/package) on the chosen trek. Coming back and
 * keeping the same trek reuses the draft; picking another trek starts a new one.
 */
export default function SelectTrekStep({ draft, onReady }: SelectTrekStepProps) {
    const create = useCreatePackage();

    const confirm = async (trek: TrekItems) => {
        if (draft && draft.trekId === trek.id) return onReady(draft.id);
        try {
            const created = await create.mutateAsync(trek.id);
            onReady(created.id);
        } catch {
            // Shown from create.error.
        }
    };

    return <TrekSelectStep initialTrekId={draft?.trekId} onConfirm={confirm} confirming={create.isPending} confirmError={create.error?.message ?? null} />;
}
