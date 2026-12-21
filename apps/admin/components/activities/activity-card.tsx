import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { format } from "date-fns";
import { CalendarDays, MapPin, MoreVertical, Mountain } from "lucide-react";
import { Badge } from "@repo/ui/components/badge";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@repo/ui/components/dropdown-menu";
import type { MyActivity } from "@/api/package/package.types";
import { activityHref, departuresHref, wizardHref } from "@/components/trek/trek-create/trek-create-steps";
import { activityFacts, plural } from "./activity-facts";
import { ACTIVITY_STATUS } from "./activity-status";
import { DeleteDraftDialog } from "./delete-draft-dialog";

/** Drafts continue in the wizard; published packages open their own page. */
const cardHref = ({ id, status }: MyActivity) => (status === "DRAFT" ? wizardHref(id) : activityHref(id));

/** A published package that can be booked but has no departure yet: its hint goes straight to the calendar. */
const needsDepartures = ({ status, state, takingBookings, nextSchedule }: MyActivity) =>
  status === "PUBLISHED" && state !== "CLOSED" && takingBookings && !nextSchedule;

/** The card's bottom right: what is left to do, or the seats. */
function activityHint({ status, state, takingBookings, bookingBlockReason, nextSchedule }: MyActivity) {
  if (status === "DRAFT") return "Continue editing";
  if (state === "CLOSED") return "Closed for good";
  if (status !== "PUBLISHED") return "Hidden from trekkers";
  if (!takingBookings) return bookingBlockReason ?? "Not taking bookings";
  if (!nextSchedule) return "Add departures";
  return nextSchedule.availableSeats > 0 ? `${plural(nextSchedule.availableSeats, "seat")} left` : "Sold out";
}

export function ActivityCard({ activity }: { activity: MyActivity }) {
  const { label, className } = ACTIVITY_STATUS[activity.state];
  const next = activity.nextSchedule;
  const title = activity.title ?? "Untitled package";

  const image = activity.coverImageUrl;
  const [deleting, setDeleting] = useState(false);

  return (
    <article className="relative flex flex-col rounded-xl border border-zinc-200 bg-white p-3 transition-colors focus-within:border-primary hover:border-primary">
      <div className="flex gap-3">
        <div className="relative flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-surface text-foreground/30">
          {image ? <Image src={image} alt="" fill sizes="96px" className="object-cover" /> : <Mountain className="size-7" />}
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex items-start justify-between gap-2">
            <Badge className={className}>{label}</Badge>
            {/* To integrate shortly: published cards get the same menu with Deactivate (PATCH /api/package/{id}/deactivate,
                reversible) and Close for good (PATCH /api/package/{id}/close; refused while a departure that has not ended has
                bookings). Both confirm with ActionDialog, as DeleteDraftDialog does. */}
            {activity.status === "DRAFT" && (
              // Above the card's link, so it opens the menu instead.
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button type="button" aria-label={`Options for ${title}`} className="relative z-10 -mr-1 cursor-pointer rounded-md p-1 text-slate-400 transition-colors hover:bg-zinc-100 hover:text-slate-600">
                    <MoreVertical className="size-4" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-fit">
                  <DropdownMenuItem onSelect={() => setDeleting(true)} className="cursor-pointer text-red-600 focus:text-red-600">Delete draft</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
          <p className="mt-auto min-h-4 truncate text-xs text-foreground/60">{activityFacts(activity)}</p>
          <h2 className="truncate font-bold text-foreground">
            {/* The link covers the whole card. */}
            <Link href={cardHref(activity)} className="outline-none after:absolute after:inset-0">{title}</Link>
          </h2>
          <p className="flex min-h-5 items-center gap-1 text-sm text-primary">
            {activity.location && <><MapPin className="size-3.5 shrink-0" /><span className="truncate">{activity.location.name}</span></>}
          </p>
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between gap-3 border-t border-zinc-200 pt-2.5 text-xs">
        <span className="flex items-center gap-1.5 text-foreground/60">
          <CalendarDays className="size-3.5" />
          {next ? format(new Date(next.startDate), "MMM d, yyyy") : "No departures yet"}
        </span>
        {needsDepartures(activity) ? (
          // Above the card's link, which opens the package's page.
          <Link href={departuresHref(activity.id)} className="relative z-10 font-medium text-primary underline-offset-2 hover:underline">{activityHint(activity)}</Link>
        ) : (
          <span className="font-medium text-primary">{activityHint(activity)}</span>
        )}
      </div>
      {deleting && <DeleteDraftDialog id={activity.id} title={title} onClose={() => setDeleting(false)} />}
    </article>
  );
}
