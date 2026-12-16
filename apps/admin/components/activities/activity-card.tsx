import Image from "next/image";
import Link from "next/link";
import { format } from "date-fns";
import { CalendarDays, MapPin, Mountain } from "lucide-react";
import { Badge } from "@repo/ui/components/badge";
import { activityState, useActivityDetails } from "@/api/package/package.services";
import type { MyActivity } from "@/api/package/package.types";
import { wizardHref } from "@/components/trek/trek-create/trek-create-steps";
import { activityFacts, activityImage, plural } from "./activity-facts";
import { ACTIVITY_STATUS } from "./activity-status";

/** Drafts continue in the wizard; published packages open their departures. */
const cardHref = ({ id, status }: MyActivity) => (status === "DRAFT" ? wizardHref(id) : `/treks/${encodeURIComponent(id)}/edit`);

/** The card's bottom right: what is left to do, or the seats. */
function activityHint({ status, nextSchedule }: MyActivity) {
  if (status === "DRAFT") return "Continue editing";
  if (status !== "PUBLISHED") return "Hidden from trekkers";
  if (!nextSchedule) return "Add departures";
  return nextSchedule.availableSeats > 0 ? `${plural(nextSchedule.availableSeats, "seat")} left` : "Sold out";
}

export function ActivityCard({ activity }: { activity: MyActivity }) {
  const details = useActivityDetails(activity.id).data;
  const { label, className } = ACTIVITY_STATUS[activityState(activity)];
  const next = activity.nextSchedule;
  const title = activity.title ?? "Untitled package";

  const image = activityImage(details);

  return (
    <article className="relative flex flex-col rounded-xl border border-zinc-200 bg-white p-3 transition-colors focus-within:border-primary hover:border-primary">
      <div className="flex gap-3">
        <div className="relative flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-surface text-foreground/30">
          {image ? <Image src={image} alt="" fill sizes="96px" className="object-cover" /> : <Mountain className="size-7" />}
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          <Badge className={className}>{label}</Badge>
          <p className="mt-auto min-h-4 truncate text-xs text-foreground/60">{activityFacts(activity, details)}</p>
          <h2 className="truncate font-bold text-foreground">
            {/* The link covers the whole card. */}
            <Link href={cardHref(activity)} className="outline-none after:absolute after:inset-0">{title}</Link>
          </h2>
          <p className="flex min-h-5 items-center gap-1 text-sm text-primary">
            {details?.location && <><MapPin className="size-3.5 shrink-0" /><span className="truncate">{details.location.name}</span></>}
          </p>
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between gap-3 border-t border-zinc-200 pt-2.5 text-xs">
        <span className="flex items-center gap-1.5 text-foreground/60">
          <CalendarDays className="size-3.5" />
          {next ? format(new Date(next.startDate), "MMM d, yyyy") : "No departures yet"}
        </span>
        <span className="font-medium text-primary">{activityHint(activity)}</span>
      </div>
    </article>
  );
}
