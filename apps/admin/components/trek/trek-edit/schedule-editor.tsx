"use client";
import { useState } from "react";
import { Button } from "@repo/ui/components/button";
import { useBookingInsights, useDepartures, usePackageDraft } from "@/api/package/package.services";
import type { Departure } from "@/api/package/package.types";
import { CancelDepartureDialog } from "@/components/activities/insights/departure-dialogs";
import StepLoading from "@/components/shared/step-loading";
import AvailabilitySidebar from "./availability-sidebar";
import CalendarSchedular from "./calendar-scheduler";
import { EditHeader } from "./edit-header";
import { ScheduleProvider } from "./schedule-context";
import { childPricingOf } from "./schedule-utils";

const asText = (value: number | null) => (value !== null ? String(value) : "");

/** A package's departure calendar: pick dates, set their price and seats, save them all at once. */
export default function ScheduleEditor({ packageId }: { packageId: string }) {
    const pkg = usePackageDraft(packageId);
    const departures = useDepartures(packageId);
    const insights = useBookingInsights(packageId);
    const [cancelling, setCancelling] = useState<Departure | null>(null);

    const failed = [pkg, departures].find((query) => query.isError && !query.data);
    if (failed) {
        return (
            <div role="alert" className="flex flex-col items-center gap-4 px-4 py-32 text-center">
                <h1 className="font-bricolage-grotesque text-2xl font-bold text-foreground">We couldn&apos;t open this calendar</h1>
                <p className="text-muted-foreground">{failed.error?.message}</p>
                <Button type="button" onClick={() => void failed.refetch()} disabled={failed.isFetching} className="h-11 px-4">Try again</Button>
            </div>
        );
    }
    if (!pkg.data || !departures.data) return <StepLoading label="Loading departures…" />;

    return (
        <ScheduleProvider
            basePrice={asText(pkg.data.defaultAdultPrice ?? pkg.data.defaultPrice)}
            childPricing={childPricingOf(pkg.data, departures.data)}
            baseMaxGroupSize={asText(pkg.data.defaultGroupSize)}
            departures={departures.data}
            pendingByDeparture={insights.data?.pendingByDeparture}
            onCancelDeparture={setCancelling}
        >
            <EditHeader packageId={packageId} title={pkg.data.title ?? "Departures"} durationDays={pkg.data.durationDays ?? 1} />
            <div className="mx-auto flex w-full flex-1 bg-slate-50">
                <AvailabilitySidebar />
                <CalendarSchedular />
            </div>
            {cancelling && <CancelDepartureDialog packageId={packageId} departure={cancelling} onClose={() => setCancelling(null)} />}
        </ScheduleProvider>
    );
}
