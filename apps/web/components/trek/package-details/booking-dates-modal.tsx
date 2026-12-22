"use client";

import { useState, useMemo, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
    Dialog,
    DialogContent,
    DialogTitle,
    DialogTrigger,
    DialogDescription
} from "@repo/ui/components/dialog";
import { Button } from "@repo/ui/components/button";
import { Check, Edit2, ArrowRight } from "lucide-react";
import { VisuallyHidden } from "@radix-ui/react-visually-hidden";
import { cn } from "@repo/ui/lib/utils";
import { motion, AnimatePresence } from "motion/react";
import { Counter } from "@/components/shared/counter";
import { formatPrice, formatShortPrice } from "@/lib/format-price";
import type { PackageSchedule } from "@/api/package/package.types";
import type { ChildPolicy } from "@/lib/child-policy";
import { useAuth } from "@/lib/auth/auth-context";
import { checkoutHref } from "@/lib/checkout-href";
import { EditTrekkersDialog, type Trekkers } from "./edit-trekkers-dialog";
import { PriceBreakdown, type PriceLine } from "./price-breakdown";
import { SCHEDULE_POPUP_WIDTH, ScheduleCalendarDialog, type CalendarSchedule } from "./schedule-calendar-dialog";

const TIME_ZONE = "Asia/Kolkata";
const LIMITED_SEATS_THRESHOLD = 5;

interface ScheduleOption extends CalendarSchedule {
    monthYear: string;
    /** For everyone going; null when the price is on request. */
    total: number | null;
    /** What the total is made of; empty when the price is on request. */
    lines: PriceLine[];
    currency: string;
    type: string;
    statusColor: string;
}

interface ScheduleGroup {
    monthYear: string;
    items: ScheduleOption[];
}

function formatDate(iso: string): string {
    const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: TIME_ZONE,
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
    }).formatToParts(new Date(iso));
    const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
    return `${get("weekday")} ${get("day")} ${get("month")}, ${get("year")}`;
}

/** The date in India, as a local date, whatever the visitor's own time zone. */
function calendarDay(iso: string): Date {
    const [year, month, day] = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(new Date(iso)).split("-").map(Number);
    return new Date(year!, month! - 1, day);
}

function formatMonthYear(iso: string): string {
    return new Intl.DateTimeFormat("en-US", {
        timeZone: TIME_ZONE,
        month: "long",
        year: "numeric",
    }).format(new Date(iso));
}

/** Priced as bookings are: the single price for everyone if there is one, else adult and child prices. */
function priceOf({ price, adultPrice, childPrice, currency }: PackageSchedule, { adults, children }: Trekkers) {
    // With one price, children pay it too.
    const adultEach = price ?? adultPrice;
    const childEach = price ?? childPrice;
    if (adultEach === null || childEach === null) return { perPerson: null, total: null, lines: [], text: "Price on request" };
    const lines: PriceLine[] = [
        { count: adults, who: adults === 1 ? "adult" : "adults", each: adultEach },
        { count: children, who: children === 1 ? "child" : "children", each: childEach },
    ].filter((line) => line.count > 0);
    return {
        perPerson: adultEach,
        total: lines.reduce((sum, line) => sum + line.count * line.each, 0),
        lines,
        text: price !== null ? `${formatPrice(price, currency)}/- person` : `${formatPrice(adultEach, currency)}/- adult • ${formatPrice(childEach, currency)}/- child`,
    };
}

/** A departure with too few seats for the group stays in the list, but can't be picked. */
function statusOf(seats: number, trekkers: number) {
    if (seats < trekkers) return { bookable: false, limited: false, status: `Only ${seats} ${seats === 1 ? "seat" : "seats"} left`, statusColor: "text-zinc-400" };
    if (seats <= LIMITED_SEATS_THRESHOLD) return { bookable: true, limited: true, status: "Limited seats left", statusColor: "text-red-400" };
    return { bookable: true, limited: false, status: "Available", statusColor: "text-emerald-500" };
}

function toOption(schedule: PackageSchedule, trekkers: Trekkers): ScheduleOption {
    const { perPerson, total, lines, text } = priceOf(schedule, trekkers);

    return {
        id: schedule.id,
        monthYear: formatMonthYear(schedule.startDate),
        day: calendarDay(schedule.startDate),
        date: formatDate(schedule.startDate),
        shortPrice: perPerson !== null ? formatShortPrice(perPerson, schedule.currency) : null,
        total,
        lines,
        currency: schedule.currency,
        price: text,
        type: "Group Pricing",
        ...statusOf(schedule.availableSeats, trekkers.adults + trekkers.children),
    };
}

function groupByMonth(items: ScheduleOption[]): ScheduleGroup[] {
    const groups: ScheduleGroup[] = [];

    for (const item of items) {
        const last = groups[groups.length - 1];
        if (last && last.monthYear === item.monthYear) {
            last.items.push(item);
        } else {
            groups.push({ monthYear: item.monthYear, items: [item] });
        }
    }

    return groups;
}

interface BookingDatesModalProps {
    packageId: string;
    schedules: PackageSchedule[];
    childPolicy: ChildPolicy;
}

export function BookingDatesModal({ packageId, schedules, childPolicy }: BookingDatesModalProps) {
    const [isOpen, setIsOpen] = useState(false);
    const router = useRouter();
    const { currentSession, openLoginModal } = useAuth();
    /** Checkout, with the date and trekkers chosen; nothing is booked until the trekker proceeds to payment there. */
    const openCheckout = (scheduleId: string) => router.push(checkoutHref({ packageId, scheduleId, ...trekkers }));
    /** Checkout needs an account: log in first (the popup stays, with the date and trekkers chosen), then carry on. */
    const next = async (scheduleId: string) => {
        if (await currentSession()) openCheckout(scheduleId);
        else openLoginModal(() => openCheckout(scheduleId));
    };
    const [trekkers, setTrekkers] = useState<Trekkers>({ adults: 1, children: 0 });
    const [isEditingTrekkers, setIsEditingTrekkers] = useState(false);
    const trekkerCount = trekkers.adults + trekkers.children;
    // No departure can take more than this.
    const maxTrekkers = Math.max(...schedules.map((schedule) => schedule.availableSeats));
    const options = useMemo(
        () => [...schedules].sort((a, b) => a.startDate.localeCompare(b.startDate)).map((schedule) => toOption(schedule, trekkers)),
        [schedules, trekkers],
    );
    const [selectedId, setSelectedId] = useState<string | null>(options[0]?.id ?? null);
    const picked = options.find((option) => option.id === selectedId) ?? null;
    // The picked date comes back if the group gets small enough for it again.
    const selected = picked?.bookable ? picked : null;
    const [isScrolled, setIsScrolled] = useState(false);
    const scrollRef = useRef<HTMLDivElement>(null);

    const grouped = useMemo(() => groupByMonth(options), [options]);
    const [visibleMonth, setVisibleMonth] = useState(grouped[0]?.monthYear ?? "");

    /** Picked in the calendar: select it and bring it into view in the list behind. */
    const selectFromCalendar = (id: string) => {
        setSelectedId(id);
        scrollRef.current?.querySelector(`[data-schedule="${id}"]`)?.scrollIntoView({ block: "center" });
    };

    // Determine visible month from scroll position
    const handleScroll = useCallback(() => {
        const container = scrollRef.current;
        if (!container) return;

        const groupEls = container.querySelectorAll<HTMLElement>("[data-month]");
        let current = grouped[0]?.monthYear ?? "";

        for (const el of groupEls) {
            if (el.offsetTop <= container.scrollTop + 300) {
                current = el.getAttribute("data-month") ?? current;
            } else {
                break;
            }
        }

        setVisibleMonth(current);
        setIsScrolled(container.scrollTop > 5);
    }, [grouped]);

    // Reset month label when modal opens
    const handleOpenChange = useCallback((open: boolean) => {
        setIsOpen(open);
        if (open) {
            setVisibleMonth(grouped[0]?.monthYear ?? "");
            setIsScrolled(false);
        }
    }, [grouped]);

    return (
        <Dialog open={isOpen} onOpenChange={handleOpenChange}>
            <DialogTrigger asChild>
                <Button className="w-full h-13.5 rounded-xl text-base font-bold cursor-pointer">
                    Show Dates
                </Button>
            </DialogTrigger>
            <DialogContent className={cn("gap-0 p-0 rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]", SCHEDULE_POPUP_WIDTH)}>
                <VisuallyHidden>
                    <DialogTitle>Select a Schedule</DialogTitle>
                    <DialogDescription>Choose your preferred trek date.</DialogDescription>
                </VisuallyHidden>

                {/* Header */}
                <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-200 shrink-0">
                    <h2 className="text-lg font-bold text-slate-800 tracking-tight">Select a Schedule</h2>
                </div>

                {/* Fixed Trekkers Info */}
                <div className="px-5 py-3 border-b border-zinc-200 shrink-0">
                    <p className="text-xs font-medium text-foreground/50">No. of Trekkers</p>
                    {trekkers.children > 0 ? (
                        // Two numbers now, so both are changed in the popup.
                        <div className="flex items-center justify-between gap-4">
                            <span className="text-base font-bold text-foreground">
                                {trekkers.adults} {trekkers.adults === 1 ? "Adult" : "Adults"} • {trekkers.children} {trekkers.children === 1 ? "Child" : "Children"}
                            </span>
                            <button type="button" aria-label="Edit trekkers" title="Edit trekkers" onClick={() => setIsEditingTrekkers(true)} className="flex size-8 cursor-pointer items-center justify-center rounded-md text-slate-600 transition-colors hover:bg-zinc-100">
                                <Edit2 className="size-4" />
                            </button>
                        </div>
                    ) : (
                        <Counter label="Adults" min={1} max={maxTrekkers} value={trekkers.adults} onChange={(adults) => setTrekkers({ ...trekkers, adults })}>
                            <span className="text-base font-bold text-foreground">{trekkers.adults} {trekkers.adults === 1 ? "Adult" : "Adults"}</span>
                        </Counter>
                    )}
                    <EditTrekkersDialog open={isEditingTrekkers} onOpenChange={setIsEditingTrekkers} trekkers={trekkers} max={maxTrekkers} policy={childPolicy} onSave={setTrekkers} />
                    <div className="flex items-baseline gap-2">
                        {childPolicy.allowed && trekkers.children === 0 && (
                            <>
                                <button type="button" onClick={() => setIsEditingTrekkers(true)} className="shrink-0 cursor-pointer text-xs font-normal leading-4 text-primary underline-offset-2 underline hover:decoration-[1.5px]">
                                    Add children
                                </button>
                                <span aria-hidden className="mt-0.5 h-3 w-px shrink-0 self-start bg-zinc-300" />
                            </>
                        )}
                        <p className="text-xs text-primary italic font-medium" aria-live="polite">
                            {trekkerCount >= maxTrekkers ? `${maxTrekkers} is the most any date can take.` : "Price & availability may change based on your update."}
                        </p>
                    </div>
                </div>

                <div className={cn(
                    "sticky top-0 z-10 flex items-center justify-between px-5 py-2 border-b border-zinc-200 shrink-0 transition-shadow duration-300",
                    isScrolled && "shadow-[0_10px_10px_rgba(0,0,0,0.1)]"
                )}>
                    <span className="text-sm font-bold text-slate-700 overflow-hidden relative inline-flex h-5 items-center">
                        <AnimatePresence mode="popLayout" initial={false}>
                            <motion.span
                                key={visibleMonth}
                                initial={{ y: 15, opacity: 0 }}
                                animate={{ y: 0, opacity: 1 }}
                                exit={{ y: -20, opacity: 0 }}
                                transition={{ duration: 0.2, ease: [0.32, 0.72, 0, 1] }}
                            >
                                {visibleMonth}
                            </motion.span>
                        </AnimatePresence>
                    </span>
                    <ScheduleCalendarDialog
                        schedules={options}
                        selectedId={selected?.id ?? null}
                        onSelect={selectFromCalendar}
                        // The selected date, unless the list was scrolled to another month.
                        openOnId={selected?.monthYear === visibleMonth ? selected.id : (grouped.find((group) => group.monthYear === visibleMonth)?.items[0]?.id ?? null)}
                    />
                </div>

                {/* Scrollable Schedule List */}
                <div ref={scrollRef} onScroll={handleScroll} className="overflow-y-auto flex-1 custom-scrollbar">
                    <div className="p-5 space-y-6">
                        {grouped.map((group) => (
                            <div key={group.monthYear} data-month={group.monthYear} className="space-y-3">

                                {/* Schedule Cards */}
                                {group.items.map((schedule) => {
                                    const isSelected = selected?.id === schedule.id;

                                    return (
                                        <div key={schedule.id} data-schedule={schedule.id} className="flex flex-col gap-2">
                                            <div
                                                onClick={() => schedule.bookable && setSelectedId(schedule.id)}
                                                aria-disabled={!schedule.bookable}
                                                className={`p-4 rounded-xl border flex items-center gap-4 transition-all duration-200 ${schedule.bookable ? 'cursor-pointer' : 'cursor-not-allowed opacity-60'}
                                                    ${isSelected
                                                        ? 'border-primary bg-primary/5 shadow-[0_0_0_1px_rgba(45,212,191,0.2)]'
                                                        : 'border-zinc-200 hover:border-zinc-300 bg-white'
                                                    }
                                                `}
                                            >
                                                {/* Radio Button */}
                                                <div className="shrink-0">
                                                    <div className={`size-4.5 rounded-full border flex items-center justify-center transition-colors
                                                        ${isSelected ? 'bg-primary border-primary' : 'border-zinc-300 bg-white'}
                                                    `}>
                                                        {isSelected && <Check className="size-3 text-white" strokeWidth={3} />}
                                                    </div>
                                                </div>

                                                {/* Info */}
                                                <div className="flex-1 flex flex-col">
                                                    <span className="text-body font-bold text-slate-800 leading-tight">
                                                        {schedule.date}
                                                    </span>
                                                    <span className="text-meta font-bold text-[#f97316] mt-0.5">
                                                        {schedule.price}
                                                    </span>
                                                    <span className="text-caption font-medium text-zinc-400 mt-0.5">
                                                        {schedule.type}
                                                    </span>
                                                </div>

                                                {/* Status */}
                                                <div className="shrink-0 text-right">
                                                    <span className={`text-[12px] font-semibold ${schedule.statusColor}`}>
                                                        {schedule.status}
                                                    </span>
                                                </div>
                                            </div>

                                            {/* Selected Warning Text */}
                                            {/* {isSelected && (
                                                <div className="text-center text-[12px] italic text-slate-500 font-medium pb-1">
                                                    Selected slot will be reserved for 15 minutes
                                                </div>
                                            )} */}
                                        </div>
                                    );
                                })}
                            </div>
                        ))}
                    </div>
                </div>

                {/* Sticky Footer */}
                <div className="p-4 bg-white border-t border-zinc-100 flex items-center justify-between shrink-0 shadow-[0_-10px_20px_rgba(0,0,0,0.15)]">
                    {selected ? (
                        <div className="flex items-baseline gap-1.5">
                            <span className="text-subheading font-bold text-slate-800">
                                {selected.total !== null ? (
                                    <PriceBreakdown lines={selected.lines} total={selected.total} currency={selected.currency}>{formatPrice(selected.total, selected.currency)}</PriceBreakdown>
                                ) : (
                                    "Price on request"
                                )}
                            </span>
                            <span className="text-meta font-medium text-zinc-400">for {trekkerCount} {trekkerCount === 1 ? "person" : "people"}</span>
                        </div>
                    ) : (
                        <p role="status" className="pr-4 text-meta font-medium text-zinc-500">
                            {picked ? `${picked.status} on ${picked.date}. Pick another date.` : "Pick a date"}
                        </p>
                    )}
                    <Button disabled={!selected} onClick={() => selected && void next(selected.id)} className="h-10 shrink-0 px-6 rounded-lg bg-primary text-white font-bold hover:bg-primary/90 flex items-center gap-1.5 shadow-sm shadow-primary/20">
                        Next
                        <ArrowRight className="size-4" strokeWidth={2.5} />
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}
