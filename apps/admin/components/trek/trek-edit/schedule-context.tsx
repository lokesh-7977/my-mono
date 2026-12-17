"use client";
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";
import type { Departure } from "@/api/package/package.types";
import { getDateFromToday, getDateId } from "@/lib/dates";
import { applyEdit, scheduleFromDeparture, type ChildPricing, type Schedule, type ScheduleUpdates } from "./schedule-utils";

type ScheduleContextType = {
    selectedDays: Date[];
    schedules: Schedule[];
    expandedId: string;
    setExpandedId: (id: string) => void;
    focusTrigger: number;
    triggerFocus: () => void;
    sidebarOpen: boolean;
    setSidebarOpen: (open: boolean) => void;
    handleDaysChange: (days: Date[] | undefined) => void;
    updateSchedule: (dateId: string, updates: ScheduleUpdates) => void;
    updateSchedules: (dateIds: string[], updates: ScheduleUpdates) => void;
    removeSchedule: (dateId: string) => void;
    removeSchedules: (dateIds: string[]) => void;
    checkedIds: string[];
    setCheckedIds: React.Dispatch<React.SetStateAction<string[]>>;
    statusFilter: string[];
    setStatusFilter: React.Dispatch<React.SetStateAction<string[]>>;
    monthFilter: string[];
    setMonthFilter: React.Dispatch<React.SetStateAction<string[]>>;
    toggleChecked: (dateId: string) => void;
    /** Opens the cancel dialog for a saved departure. */
    cancelDeparture: (departure: Departure) => void;
    /** Unpaid bookings per departure id; undefined while unknown, which blocks cancelling. */
    pendingByDeparture: Record<string, number> | undefined;
    childPricing: ChildPricing;
    tomorrow: Date;
    yearFromTomorrow: Date;
};

const ScheduleContext = createContext<ScheduleContextType | null>(null);

export function useSchedule() {
    const ctx = useContext(ScheduleContext);
    if (!ctx) throw new Error("useSchedule must be used within a ScheduleProvider");
    return ctx;
}

type ScheduleProviderProps = {
    children: ReactNode;
    /** The package's estimates, to prefill new dates. */
    basePrice: string;
    baseMaxGroupSize: string;
    childPricing: ChildPricing;
    /** Saved departures, from the API. */
    departures: Departure[];
    pendingByDeparture: Record<string, number> | undefined;
    onCancelDeparture: (departure: Departure) => void;
};

/**
 * The calendar's working copy: the saved departures, plus what isn't saved yet (new dates, changed
 * prices and group sizes). Only the unsaved part is state, so a save or a cancellation shows as soon as the departures
 * are loaded again: a new date gives way to the saved one, and a value equal to the saved one is no edit.
 */
export function ScheduleProvider({ children, basePrice, baseMaxGroupSize, childPricing, departures, pendingByDeparture, onCancelDeparture }: ScheduleProviderProps) {
    const tomorrow = useMemo(() => getDateFromToday(1), []);
    const yearFromTomorrow = useMemo(() => getDateFromToday(365), []);

    const [added, setAdded] = useState<Schedule[]>([]);
    /** Changes to saved departures, by date. */
    const [edits, setEdits] = useState<Record<string, ScheduleUpdates>>({});
    const [expandedId, setExpandedId] = useState("");
    const [focusTrigger, setFocusTrigger] = useState(0);
    const triggerFocus = useCallback(() => setFocusTrigger((count) => count + 1), []);
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [checkedIds, setCheckedIds] = useState<string[]>([]);
    const [statusFilter, setStatusFilter] = useState<string[]>([]);
    const [monthFilter, setMonthFilter] = useState<string[]>([]);

    const saved = useMemo(() => {
        const byDate = new Map<string, Schedule>();
        for (const departure of departures) {
            const schedule = scheduleFromDeparture(departure);
            if (schedule.date < tomorrow) continue;
            const id = getDateId(schedule.date);
            // One per date: a cancelled departure gives way to a live one.
            if (!byDate.has(id) || byDate.get(id)!.status === "cancelled") byDate.set(id, schedule);
        }
        return byDate;
    }, [departures, tomorrow]);

    const schedules = useMemo(() => {
        const withEdits = [...saved].map(([id, schedule]) => applyEdit(schedule, edits[id]));
        return [...withEdits, ...added.filter((schedule) => !saved.has(getDateId(schedule.date)))].sort((a, b) => a.date.getTime() - b.date.getTime());
    }, [saved, edits, added]);
    const selectedDays = useMemo(() => schedules.map((schedule) => schedule.date), [schedules]);

    const handleDaysChange = (days: Date[] | undefined) => {
        const picked = new Map((days ?? []).map((day) => [getDateId(day), day]));
        if ([...saved.keys()].some((id) => !picked.has(id))) {
            toast.info("This departure is already saved.", { description: "Use the pencil on the date to change it, or its menu in the list to cancel it." });
        }
        setAdded((prev) => {
            const kept = prev.filter((schedule) => picked.has(getDateId(schedule.date)));
            const known = new Set([...saved.keys(), ...kept.map((schedule) => getDateId(schedule.date))]);
            const fresh = [...picked].filter(([id]) => !known.has(id)).map(([, date]) => ({
                date,
                price: basePrice,
                split: childPricing.byDefault,
                childPrice: childPricing.baseChildPrice,
                maxGroupSize: baseMaxGroupSize,
            }));
            return [...kept, ...fresh];
        });
        setExpandedId("");
    };

    const updateSchedules = (dateIds: string[], updates: ScheduleUpdates) => {
        const ids = new Set(dateIds);
        setAdded((prev) => prev.map((schedule) => (ids.has(getDateId(schedule.date)) ? { ...schedule, ...updates } : schedule)));
        setEdits((prev) => ({ ...prev, ...Object.fromEntries(dateIds.filter((id) => saved.has(id)).map((id) => [id, { ...prev[id], ...updates }])) }));
    };

    const removeSchedules = (dateIds: string[]) => {
        const ids = new Set(dateIds);
        setAdded((prev) => prev.filter((schedule) => !ids.has(getDateId(schedule.date))));
        setExpandedId((prev) => (ids.has(prev) ? "" : prev));
        setCheckedIds((prev) => prev.filter((id) => !ids.has(id)));
    };

    const toggleChecked = (dateId: string) => setCheckedIds((prev) => (prev.includes(dateId) ? prev.filter((id) => id !== dateId) : [...prev, dateId]));

    return (
        <ScheduleContext.Provider value={{
            selectedDays,
            schedules,
            expandedId,
            setExpandedId,
            focusTrigger,
            triggerFocus,
            sidebarOpen,
            setSidebarOpen,
            handleDaysChange,
            updateSchedule: (dateId, updates) => updateSchedules([dateId], updates),
            updateSchedules,
            removeSchedule: (dateId) => removeSchedules([dateId]),
            removeSchedules,
            checkedIds,
            setCheckedIds,
            statusFilter,
            setStatusFilter,
            monthFilter,
            setMonthFilter,
            toggleChecked,
            cancelDeparture: onCancelDeparture,
            pendingByDeparture,
            childPricing,
            tomorrow,
            yearFromTomorrow,
        }}>
            {children}
        </ScheduleContext.Provider>
    );
}
