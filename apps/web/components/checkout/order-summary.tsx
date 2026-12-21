"use client";

import { useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { format } from "date-fns";
import { CalendarDays, CalendarX, Clock3, Edit2, UserRound, UsersRound, Wallet } from "lucide-react";
import { EditTrekkersDialog, type Trekkers } from "@/components/trek/package-details/edit-trekkers-dialog";
import type { ChildPolicy } from "@/lib/child-policy";
import type { CheckoutTrip } from "./checkout-types";

const day = (iso: string) => format(new Date(iso), "d MMM, yyyy");
const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

function Row({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-2.5 text-sm">
      <span className="flex size-5 shrink-0 items-center justify-center text-foreground/50">{icon}</span>
      <span className="text-foreground/60">{label}:</span>
      <span className="min-w-0 font-semibold text-foreground">{children}</span>
    </div>
  );
}

interface OrderSummaryProps {
  trip: CheckoutTrip;
  trekkers: Trekkers;
  /** Changing who is going; null once it can't change (after paying). */
  onTrekkersChange: ((trekkers: Trekkers) => void) | null;
  /** The most one departure can take, for the trekkers popup. */
  maxTrekkers: number;
  childPolicy: ChildPolicy;
}

/** The trek being booked, its dates and who is going. */
export function OrderSummary({ trip, trekkers, onTrekkersChange, maxTrekkers, childPolicy }: OrderSummaryProps) {
  const [editing, setEditing] = useState(false);
  const { host } = trip;
  const who = [plural(trekkers.adults, "Adult", "Adults"), trekkers.children > 0 && plural(trekkers.children, "Child", "Children")].filter(Boolean).join(", ");

  return (
    <section aria-labelledby="order-summary" className="rounded-xl border border-zinc-200 bg-white p-4">
      <h3 id="order-summary" className="mb-3 font-bricolage-grotesque text-lg font-bold leading-snug text-foreground">{trip.packageTitle}</h3>
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center gap-2.5 text-sm">
          <span className="relative flex size-5 shrink-0 items-center justify-center overflow-hidden rounded-full bg-zinc-200 text-foreground/50">
            {host.avatarUrl ? <Image src={host.avatarUrl} alt="" fill sizes="20px" className="object-cover" /> : <UserRound className="size-3.5" />}
          </span>
          <span className="text-foreground/60">Host:</span>
          {host.id ? (
            <Link href={`/host/${host.id}`} className="font-semibold text-primary underline-offset-2 hover:underline">{host.name}</Link>
          ) : (
            <span className="font-semibold text-primary">{host.name}</span>
          )}
        </div>
        <Row icon={<Clock3 className="size-4" />} label="Duration">{trip.duration}</Row>
        <Row icon={<CalendarDays className="size-4" />} label="Schedule">
          {day(trip.startDate)} <span className="font-normal text-foreground/60">to</span> {day(trip.endDate)}
        </Row>
      </div>

      <div className="my-3 flex items-center justify-between gap-3 border-y border-zinc-200 py-3">
        <Row icon={<UsersRound className="size-4" />} label="Trekkers">{who}</Row>
        {onTrekkersChange && (
          <button type="button" onClick={() => setEditing(true)} className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-md bg-zinc-100 px-3 py-1.5 text-xs font-semibold text-foreground/60 transition-colors hover:bg-zinc-200 hover:text-foreground">
            Change <Edit2 className="size-3" />
          </button>
        )}
      </div>

      <div className="flex flex-col gap-1.5 text-xs text-foreground/50">
        {trip.cancelBefore && (
          <p className="flex items-center gap-2">
            <CalendarX className="size-3.5 shrink-0" />
            <span>Cancel before <strong className="font-semibold text-foreground/70">{format(new Date(trip.cancelBefore), "h:mm a 'on' d MMM, yyyy")}</strong> for a full refund.</span>
          </p>
        )}
        <p className="flex items-center gap-2">
          <Wallet className="size-3.5 shrink-0" />
          <span>Pay <strong className="font-semibold text-foreground/70">{trip.depositPercent}%</strong> to reserve your seats.</span>
        </p>
      </div>

      {onTrekkersChange && (
        <EditTrekkersDialog open={editing} onOpenChange={setEditing} trekkers={trekkers} max={maxTrekkers} policy={childPolicy} onSave={onTrekkersChange} />
      )}
    </section>
  );
}
