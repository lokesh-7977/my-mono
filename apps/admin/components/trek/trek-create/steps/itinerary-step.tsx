"use client";

import { useState } from "react";
import { Loader2, Pencil, Route } from "lucide-react";
import { Button } from "@repo/ui/components/button";
import { usePackageDraft, usePackageRoutes, useSaveItinerary } from "@/api/package/package.services";
import FormFooter from "@/components/shared/form-footer";
import ItineraryEditor from "../itinerary-editor";
import ItinerarySummary from "../itinerary-summary";
import { sameJson } from "@/lib/same-json";
import { itemFromDay, itinerarySave, trekTypeFrom, type ItineraryItem, type TrekType } from "../itinerary.schema";
import type { DraftStepProps } from "./step-props";

/**
 * Itinerary: with nothing saved yet, the editor opens on the trek's default route (a dropdown in it
 * switches routes or starts from scratch). Afterwards the step shows the days, and Edit reopens the
 * editor, where the route and type can change too. Each save sends the whole itinerary, if it changed.
 */
export default function ItineraryStep({ draftId, onNext, onBack }: DraftStepProps) {
    const draft = usePackageDraft(draftId);
    const routes = usePackageRoutes(draftId);
    const save = useSaveItinerary(draftId);

    const savedDays = draft.data?.itineraryDays ?? [];
    const savedRouteId = draft.data?.routeId ?? null;
    const savedType = trekTypeFrom(draft.data?.itineraryType);
    const savedItems = savedDays.map(itemFromDay);
    const savedRouteName = routes.data?.find((route) => route.id === savedRouteId)?.name ?? null;
    // Straight into the editor the first time; afterwards, the summary.
    const [editorOpen, setEditorOpen] = useState(savedDays.length === 0);
    const [stepError, setStepError] = useState<string | null>(null);

    const saveItems = async (items: ItineraryItem[], routeId: string | null, trekType: TrekType) => {
        const itinerary = itinerarySave(items, routeId, trekType);
        const unchanged = savedDays.length > 0 && sameJson(itinerary, itinerarySave(savedItems, savedRouteId, savedType));
        try {
            if (!unchanged) await save.mutateAsync(itinerary);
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

    if (editorOpen && routes.isSuccess) {
        return (
            <ItineraryEditor
                draftId={draftId}
                routes={routes.data}
                saved={savedDays.length ? { items: savedItems, routeId: savedRouteId, trekType: savedType } : null}
                title={draft.data?.title ?? "Itinerary"}
                saving={save.isPending}
                error={save.error?.message ?? null}
                onSave={(items, routeId, trekType) => void saveItems(items, routeId, trekType)}
                onBack={() => setEditorOpen(false)}
            />
        );
    }

    return (
        <div className="w-full pb-24">
            <div className="mb-8 flex items-end justify-between gap-4">
                <div>
                    <h1 className="mb-2 font-bricolage-grotesque text-3xl font-bold text-foreground">Itinerary Setup</h1>
                    <p className="text-muted-foreground">
                        Lay out your trek day by day.{savedRouteName && ` Based on ${savedRouteName}.`}
                    </p>
                </div>
                {savedItems.length > 0 && (
                    <Button type="button" variant="outline" onClick={() => setEditorOpen(true)} className="h-10 shrink-0 gap-2 bg-white px-4">
                        <Pencil className="size-4" /> Edit
                    </Button>
                )}
            </div>
            <div className="rounded-2xl border border-border/60 bg-white p-8 shadow-sm">
                {savedItems.length > 0 ? (
                    <ItinerarySummary items={savedItems} trekType={savedType} />
                ) : routes.isPending ? (
                    <div className="flex h-40 items-center justify-center gap-2 text-sm text-foreground/60" role="status">
                        <Loader2 className="size-4 animate-spin" /> Loading the trek&apos;s routes…
                    </div>
                ) : routes.isError ? (
                    <p role="alert" className="py-10 text-center text-sm text-danger-red">{routes.error.message}</p>
                ) : (
                    <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border/60 bg-slate-50/50 px-4 py-16 text-center">
                        <Route className="mb-4 size-8 text-primary/60" />
                        <h3 className="mb-2 text-xl font-bold text-foreground">No itinerary yet</h3>
                        <p className="mb-6 max-w-80 text-sm text-muted-foreground">Start from one of the trek&apos;s routes, or plan your own from scratch.</p>
                        <Button type="button" onClick={() => setEditorOpen(true)} className="h-11 rounded-xl px-6 font-bold">
                            Create Itinerary
                        </Button>
                    </div>
                )}
                <FormFooter onContinue={next} onBack={onBack} error={stepError} submitLabel={draft.data?.status === "DRAFT" ? undefined : "Done"} />
            </div>
        </div>
    );
}
