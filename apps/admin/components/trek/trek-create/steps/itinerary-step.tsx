"use client";

import { useState } from "react";
import { Loader2, Route } from "lucide-react";
import { Button } from "@repo/ui/components/button";
import { usePackageDraft, usePackageItinerary, usePackageRoutes, useSaveItinerary } from "@/api/package/package.services";
import FormFooter from "@/components/shared/form-footer";
import ItineraryEditor from "../itinerary-editor";
import ItinerarySummary from "../itinerary-summary";
import { hasItineraryChanges, itemFromDay, planItinerarySave, type ItineraryItem } from "../itinerary.schema";
import type { DraftStepProps } from "./step-props";

/**
 * Itinerary: with nothing saved yet, the editor opens on the trek's default route (a dropdown in it
 * switches routes); saving creates the itinerary. Afterwards the step shows the days, and Edit changes
 * single days. Only changes are sent.
 */
export default function ItineraryStep({ draftId, onNext, onBack }: DraftStepProps) {
    const draft = usePackageDraft(draftId);
    const itinerary = usePackageItinerary(draftId);
    const routes = usePackageRoutes(draftId);
    const save = useSaveItinerary(draftId);

    const savedDays = itinerary.data?.days ?? [];
    const savedItems = savedDays.map(itemFromDay);
    const savedRouteName = routes.data?.find((route) => route.id === itinerary.data?.routeId)?.name ?? null;
    // Straight into the editor the first time; afterwards, the summary.
    const [editorOpen, setEditorOpen] = useState(savedDays.length === 0);
    const [stepError, setStepError] = useState<string | null>(null);

    const saveItems = async (items: ItineraryItem[], routeId: string | null) => {
        const plan = planItinerarySave(items, itinerary.data, routeId);
        try {
            if (hasItineraryChanges(plan)) await save.mutateAsync(plan!);
            setEditorOpen(false);
            setStepError(null);
        } catch {
            // Shown in the editor from save.error; the editor keeps the vendor's changes.
        }
    };

    const next = () => {
        if (savedDays.length === 0) return setStepError("Add the itinerary before continuing.");
        onNext();
    };

    // Starting from scratch waits on the API (package-create-checklist.md §5), so a trek without routes can't get an itinerary yet.
    const noRoutes = routes.isSuccess && routes.data.length === 0 && savedDays.length === 0;

    if (editorOpen && routes.isSuccess && !noRoutes) {
        return (
            <ItineraryEditor
                draftId={draftId}
                routes={routes.data}
                saved={savedDays.length ? { items: savedItems, routeId: itinerary.data?.routeId ?? null } : null}
                title={draft.data?.title ?? "Itinerary"}
                saving={save.isPending}
                error={save.error?.message ?? null}
                onSave={(items, routeId) => void saveItems(items, routeId)}
                onBack={() => setEditorOpen(false)}
            />
        );
    }

    return (
        <div className="w-full pb-24">
            <div className="mb-8">
                <h1 className="mb-2 font-bricolage-grotesque text-3xl font-bold text-foreground">Itinerary Setup</h1>
                <p className="text-muted-foreground">
                    Lay out your trek day by day.{savedRouteName && ` Based on ${savedRouteName}.`}
                </p>
            </div>
            <div className="rounded-2xl border border-border/60 bg-white p-8 shadow-sm">
                {savedItems.length > 0 ? (
                    <ItinerarySummary items={savedItems} onEdit={() => setEditorOpen(true)} />
                ) : routes.isPending ? (
                    <div className="flex h-40 items-center justify-center gap-2 text-sm text-foreground/60" role="status">
                        <Loader2 className="size-4 animate-spin" /> Loading the trek&apos;s routes…
                    </div>
                ) : routes.isError ? (
                    <p role="alert" className="py-10 text-center text-sm text-danger-red">{routes.error.message}</p>
                ) : noRoutes ? (
                    <p className="py-10 text-center text-sm text-foreground/60">
                        This trek has no route to start from yet, and starting from scratch is coming soon.
                    </p>
                ) : (
                    <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border/60 bg-slate-50/50 px-4 py-16 text-center">
                        <Route className="mb-4 size-8 text-primary/60" />
                        <h3 className="mb-2 text-xl font-bold text-foreground">No itinerary yet</h3>
                        <p className="mb-6 max-w-80 text-sm text-muted-foreground">Start from one of the trek&apos;s routes and adjust the days to your trail.</p>
                        <Button type="button" onClick={() => setEditorOpen(true)} className="h-11 rounded-xl px-6 font-bold">
                            Create Itinerary
                        </Button>
                    </div>
                )}
                <FormFooter onContinue={next} onBack={onBack} error={stepError} />
            </div>
        </div>
    );
}
