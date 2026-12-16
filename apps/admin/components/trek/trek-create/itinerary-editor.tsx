"use client";

import { useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import EditorHeader from "@/components/shared/editor-header";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@repo/ui/components/select";
import { useRouteTemplate } from "@/api/package/package.services";
import type { PackageRoute } from "@/api/package/package.types";
import { scrollToFirstError, toastValidation } from "@/lib/toast-form-errors";
import ItinerarySidebar from "./itinerary-sidebar";
import ItineraryItemEditor from "./itinerary-item-editor";
import { firstStopOutOfOrder, isItemValid, itemFromDay, itemLabel, missingInItem, newItineraryItem, trekTypeFrom, type ItineraryItem, type TrekType } from "./itinerary.schema";

interface ItineraryEditorProps {
    draftId: string;
    /** The trek's routes, to start from. */
    routes: PackageRoute[];
    /** The saved itinerary, when there is one: the editor starts from it, and the route and type can't change. */
    saved: { items: ItineraryItem[]; routeId: string | null; trekType: TrekType } | null;
    /** e.g. the package name. */
    title: string;
    saving: boolean;
    error: string | null;
    /** Called with complete items, the route they started from (null: from scratch) and the type. */
    onSave: (items: ItineraryItem[], routeId: string | null, trekType: TrekType) => void;
    onBack: () => void;
}

/** The editor opens on the first route the API returns, or from scratch if there is none; the dropdown switches. */
const defaultRoute = (routes: PackageRoute[]) => routes[0] ?? null;

/** The dropdown's value for "New route": the vendor's own days, from scratch (routeId null). */
const NEW_ROUTE = "__new__";

/**
 * Full-screen itinerary editor: a list of days on the left, the selected day on the right. Until the
 * itinerary is saved, a route dropdown in the header loads that route's template days, so the vendor
 * can compare routes in place. It edits a working copy; nothing is sent until Save.
 */
export default function ItineraryEditor({ draftId, routes, saved, title, saving, error, onSave, onBack }: ItineraryEditorProps) {
    const [routeId, setRouteId] = useState<string | null>(saved ? saved.routeId : defaultRoute(routes)?.id ?? null);
    const template = useRouteTemplate(draftId, saved ? null : routeId);
    const [items, setItems] = useState<ItineraryItem[]>(() => saved?.items ?? (routeId ? [] : [newItineraryItem()]));
    /** The route whose template the items came from, and whether the vendor has edited them since. */
    const [loadedRouteId, setLoadedRouteId] = useState<string | null>(saved ? routeId : null);
    const [edited, setEdited] = useState(false);
    const [activeItemId, setActiveItemId] = useState("");
    // A route sets the type it comes with; the vendor can change it until the itinerary is saved.
    const [trekType, setTrekType] = useState<TrekType>(saved?.trekType ?? "multi");
    const [checked, setChecked] = useState(false);
    const rootRef = useRef<HTMLDivElement>(null);

    // A newly picked route's days arrive: they become the working copy (adjusting state while rendering).
    if (!saved && template.data && template.data.routeId === routeId && loadedRouteId !== routeId) {
        const fromTemplate = template.data.days.map(itemFromDay);
        setItems(fromTemplate.length ? fromTemplate : [newItineraryItem()]);
        setTrekType(trekTypeFrom(template.data.itineraryType));
        setLoadedRouteId(routeId);
        setEdited(false);
        setActiveItemId("");
    }

    const changeRoute = (value: string) => {
        const next = value === NEW_ROUTE ? null : value;
        if (next === routeId) return;
        const name = routes.find((route) => route.id === next)?.name ?? "this route";
        const question = next ? `Replace your days with ${name}'s days?` : "Start again with an empty itinerary?";
        if (edited && !window.confirm(`${question} Your changes will be lost.`)) return;
        setRouteId(next);
        if (next === null) {
            setItems([newItineraryItem()]);
            setLoadedRouteId(null);
            setEdited(false);
            setActiveItemId("");
        }
        setChecked(false);
    };

    // Fall back to the first item when the selected one was removed.
    const activeItem = items.find((item) => item.id === activeItemId) ?? items[0];
    const activeIndex = activeItem ? items.indexOf(activeItem) : -1;

    const change = (update: (prev: ItineraryItem[]) => ItineraryItem[]) => {
        setItems(update);
        setEdited(true);
    };
    const updateItem = (id: string, updates: Partial<ItineraryItem>) => change((prev) => prev.map((item) => (item.id === id ? { ...item, ...updates } : item)));
    const removeItem = (id: string) => change((prev) => prev.filter((item) => item.id !== id));
    const addItem = () => {
        const item = newItineraryItem();
        change((prev) => [...prev, item]);
        setActiveItemId(item.id);
    };

    const incomplete = items.filter((item) => !isItemValid(item, trekType));
    const outOfOrder = trekType === "single" ? firstStopOutOfOrder(items) : undefined;
    const problem = items.length === 0
        ? `Add at least one ${trekType === "multi" ? "day" : "stop"}.`
        : incomplete[0]
            ? `${itemLabel(trekType, items.indexOf(incomplete[0]))} needs: ${missingInItem(incomplete[0], trekType).join(", ")}.`
            : outOfOrder
                ? `${itemLabel(trekType, items.indexOf(outOfOrder))} can't be earlier than the stop before it.`
                : null;
    const loadingTemplate = !saved && routeId !== null && loadedRouteId !== routeId;

    const save = () => {
        setChecked(true);
        if (problem) {
            toastValidation(problem);
            const first = incomplete[0] ?? outOfOrder;
            if (first) setActiveItemId(first.id);
            scrollToFirstError(rootRef.current);
            return;
        }
        onSave(items, routeId, trekType);
    };

    return (
        <div ref={rootRef} className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-slate-50">
            <EditorHeader
                title={title}
                subTitle={`Itinerary • ${items.length} ${trekType === "multi" ? (items.length === 1 ? "day" : "days") : (items.length === 1 ? "stop" : "stops")}`}
                actions={<>
                    {(error || (checked && problem)) && (
                        <p role={error ? "alert" : undefined} className="mr-2 max-w-80 truncate text-sm text-danger-red" title={error ?? problem ?? ""}>{error ?? problem}</p>
                    )}
                    {routes.length > 0 && (
                        <div className="mr-2 flex items-center gap-2 text-sm font-medium text-slate-600" title={saved ? "The route is set once the itinerary is saved; edit the days instead." : undefined}>
                            Route
                            {/* A toolbar control, not a form field: the Select primitives, without FormSelect's label and error row. */}
                            <Select value={routeId ?? NEW_ROUTE} onValueChange={changeRoute} disabled={saved !== null || saving}>
                                <SelectTrigger className="h-9! min-w-56 rounded-xl border border-border/60 bg-white px-4 text-sm font-semibold text-foreground outline-none focus:border-primary! focus:ring-1! focus:ring-primary! disabled:opacity-100 disabled:text-foreground/60">
                                    <SelectValue placeholder="Pick a route" />
                                </SelectTrigger>
                                <SelectContent position="popper" className="z-60 w-(--radix-select-trigger-width)">
                                    {routes.map((route) => (
                                        <SelectItem key={route.id} value={route.id} className="h-11 px-4">
                                            {route.name}{route.distanceKm ? ` · ${route.distanceKm} km` : ""}
                                        </SelectItem>
                                    ))}
                                    <SelectItem value={NEW_ROUTE} className="h-11 px-4">New route</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    )}
                    <button type="button" onClick={onBack} disabled={saving} className="rounded-lg px-4 py-2 text-sm font-bold text-slate-600 transition-colors hover:bg-slate-100">
                        Back
                    </button>
                    <button type="button" onClick={save} disabled={saving || loadingTemplate} className="rounded-lg bg-primary px-6 py-2 text-sm font-bold text-white shadow-sm transition-colors hover:bg-primary/90 disabled:opacity-60">
                        {saving ? "Saving…" : "Save"}
                    </button>
                </>}
            />

            {loadingTemplate ? (
                <div className="flex flex-1 items-center justify-center gap-2 text-sm text-foreground/60" role="status">
                    {template.isError ? (
                        <span role="alert" className="text-danger-red">{template.error.message}</span>
                    ) : (
                        <><Loader2 className="size-4 animate-spin" /> Loading the route&apos;s days…</>
                    )}
                </div>
            ) : (
                <div className="mx-auto flex w-full flex-1 bg-slate-50">
                    <ItinerarySidebar
                        items={items}
                        activeItemId={activeItem?.id ?? ""}
                        onItemSelect={setActiveItemId}
                        onItemRemove={removeItem}
                        onItemAdd={addItem}
                        trekType={trekType}
                        onTrekTypeChange={setTrekType}
                        typeLocked={saved !== null || saving}
                    />
                    <div className="flex-1 bg-slate-50 pb-4 pt-2">
                        <ItineraryItemEditor item={activeItem} itemIndex={activeIndex} trekType={trekType} showMissing={checked} timeOutOfOrder={checked && activeItem !== undefined && activeItem === outOfOrder} onUpdate={updateItem} onRemove={removeItem} />
                    </div>
                </div>
            )}
        </div>
    );
}
