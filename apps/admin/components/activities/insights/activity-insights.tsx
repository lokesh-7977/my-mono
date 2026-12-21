"use client";

import Image from "next/image";
import Link from "next/link";
import { format } from "date-fns";
import { CalendarClock, CalendarDays, CalendarPlus, Clock, MapPin, Mountain, Pencil, Users, Wallet } from "lucide-react";
import { Badge } from "@repo/ui/components/badge";
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@repo/ui/components/breadcrumb";
import { Button } from "@repo/ui/components/button";
import { activityState, useActivityDetails, useBookingInsights, useDepartures } from "@/api/package/package.services";
import { StatCard } from "@/components/dashboard/stat-card";
import StepLoading from "@/components/shared/step-loading";
import { departuresHref, editHref, wizardHref } from "@/components/trek/trek-create/trek-create-steps";
import { activityFacts, activityImage, draftFacts } from "../activity-facts";
import { ACTIVITY_STATUS } from "../activity-status";
import { DeparturesTable } from "./departures-table";
import { formatRupees, isUpcoming } from "./departure-utils";

/** One package for its vendor: what it is, how it sells, and its departures. */
export function ActivityInsights({ packageId }: { packageId: string }) {
  const details = useActivityDetails(packageId);
  const departures = useDepartures(packageId);
  const insights = useBookingInsights(packageId);

  if (details.isPending) return <StepLoading label="Loading your activity…" />;
  if (details.isError) {
    return (
      <div role="alert" className="flex flex-col items-center gap-4 px-4 py-24 text-center">
        <h1 className="font-bricolage-grotesque text-2xl font-bold text-foreground">We couldn&apos;t open this activity</h1>
        <p className="text-sm text-foreground/60">{details.error.message}</p>
        <div className="flex gap-3">
          <Button type="button" onClick={() => void details.refetch()} disabled={details.isFetching} className="h-10 px-4">Try again</Button>
          <Button asChild variant="outline" className="h-10 px-4"><Link href="/treks">My Activities</Link></Button>
        </div>
      </div>
    );
  }

  const activity = details.data;
  const title = activity.title ?? "Untitled package";
  const image = activityImage(activity);
  const upcoming = departures.data?.filter((departure) => departure.status === "OPEN" && isUpcoming(departure));
  const next = upcoming?.[0];
  // Unknown until the departures load, so the badge never shows the wrong state first.
  const status = upcoming ? ACTIVITY_STATUS[activityState({ status: activity.status, nextSchedule: next })] : null;
  const summary = insights.data?.summary;
  const bookingStat = (value: string | undefined) => value ?? (insights.isPending ? "…" : "—");

  return (
    <main className="mx-auto w-full max-w-310 px-6 py-8">
      <Breadcrumb className="mb-4">
        <BreadcrumbList>
          <BreadcrumbItem><BreadcrumbLink asChild><Link href="/">Dashboard</Link></BreadcrumbLink></BreadcrumbItem>
          <BreadcrumbSeparator>/</BreadcrumbSeparator>
          <BreadcrumbItem><BreadcrumbLink asChild><Link href="/treks">My Activities</Link></BreadcrumbLink></BreadcrumbItem>
          <BreadcrumbSeparator>/</BreadcrumbSeparator>
          <BreadcrumbItem><BreadcrumbPage className="font-medium">{title}</BreadcrumbPage></BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-bricolage-grotesque text-3xl font-bold text-foreground">{title}</h1>
        {activity.status === "DRAFT" ? (
          <Button asChild variant="outline" className="h-10 bg-white px-4"><Link href={wizardHref(packageId)}>Continue editing</Link></Button>
        ) : (
          <div className="flex flex-wrap gap-3">
            <Button asChild variant="outline" className="h-10 gap-2 bg-white px-4">
              <Link href={departuresHref(packageId)}><CalendarPlus className="size-4" /> Departure calendar</Link>
            </Button>
            <Button asChild variant="outline" className="h-10 gap-2 bg-white px-4">
              <Link href={editHref(packageId)}><Pencil className="size-4" /> Edit Trek</Link>
            </Button>
          </div>
        )}
      </div>

      <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-[2fr_3fr]">
        <div className="rounded-xl border border-zinc-200 bg-white p-3">
          <div className="relative mb-3 flex h-44 items-center justify-center overflow-hidden rounded-lg bg-surface text-foreground/30">
            {image ? <Image src={image} alt="" fill sizes="480px" className="object-cover" /> : <Mountain className="size-10" />}
          </div>
          <div className="flex min-h-5 items-center justify-between gap-3">
            <p className="text-xs text-foreground/60">{activityFacts(draftFacts(activity))}</p>
            {status && <Badge className={status.className}>{status.label}</Badge>}
          </div>
          {activity.location && <p className="mt-1.5 flex items-center gap-1 text-sm text-primary"><MapPin className="size-3.5" />{activity.location.name}</p>}
          <div className="mt-3 flex items-center justify-between border-t border-zinc-200 pt-2.5 text-xs">
            <span className="flex items-center gap-1.5 text-foreground/60">
              <CalendarDays className="size-3.5" />
              {next ? format(new Date(next.startDate), "MMM d, yyyy") : upcoming ? "No upcoming departures" : "…"}
            </span>
            {next && <span className="font-medium text-primary">{next.availableSeats}/{next.maxParticipants} seats left</span>}
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <StatCard icon={Users} label="Total Bookings" value={bookingStat(summary && String(summary.totalBookings))} />
          <StatCard
            icon={Clock}
            label="Pending Bookings"
            value={bookingStat(summary && String(summary.pendingBookings))}
            badge={summary?.pendingBookings ? { label: "Awaiting payment", tone: "warning" } : undefined}
          />
          <StatCard icon={Wallet} label="Confirmed Revenue" value={bookingStat(summary && formatRupees(summary.confirmedRevenue))} />
          <StatCard icon={CalendarClock} label="Upcoming Departures" value={upcoming ? String(upcoming.length) : departures.isPending ? "…" : "—"} />
        </div>
      </div>
      {insights.isError && <p role="alert" className="mb-4 text-sm text-danger-red">We couldn&apos;t load this activity&apos;s bookings: {insights.error.message}</p>}

      <DeparturesTable packageId={packageId} pendingByDeparture={insights.data?.pendingByDeparture} />
    </main>
  );
}
