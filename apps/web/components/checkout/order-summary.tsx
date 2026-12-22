import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { format, subDays } from "date-fns";
import { CalendarDays, CalendarX, Clock3, Edit2, UserRound, UsersRound, Wallet } from "lucide-react";
import type { CheckoutTrip } from "./checkout-types";

const day = (iso: string) => format(new Date(iso), "d MMM, yyyy");
/** Days before the trek starts that a cancellation still gets a full refund. TEMPORARY: fixed until vendors set their own policy. */
const FULL_REFUND_DAYS = 6;
/** The least share of the price that reserves the seats; the same on every trek. */
const RESERVE_PERCENT = 20;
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
  /** Opens the trekkers popup; null once the trekker has gone to pay. */
  onChangeTrekkers: (() => void) | null;
}

/** The trek being booked, its dates and who is going. */
export function OrderSummary({ trip, onChangeTrekkers }: OrderSummaryProps) {
  const { host, trekkers } = trip;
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

      <div className="mt-3 flex items-center justify-between gap-3 border-t border-zinc-200 pt-3">
        <Row icon={<UsersRound className="size-4" />} label="Trekkers">{who}</Row>
        {onChangeTrekkers && (
          <button type="button" onClick={onChangeTrekkers} className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-md bg-zinc-100 px-3 py-1.5 text-xs font-semibold text-foreground/60 transition-colors hover:bg-zinc-200 hover:text-foreground">
            Change <Edit2 className="size-3" />
          </button>
        )}
      </div>

      <div className="mt-3 flex flex-col gap-1.5 border-t border-zinc-200 pt-3 text-xs text-foreground/50">
        <p className="flex items-center gap-2">
          <CalendarX className="size-3.5 shrink-0" />
          <span>Cancel before <strong className="font-semibold text-foreground/70">{day(subDays(new Date(trip.startDate), FULL_REFUND_DAYS).toISOString())}</strong> for a full refund.</span>
        </p>
        <p className="flex items-center gap-2">
          <Wallet className="size-3.5 shrink-0" />
          <span>Pay <strong className="font-semibold text-foreground/70">{RESERVE_PERCENT}%</strong> to reserve your seats.{" "}<Link href="/terms" className="font-semibold text-primary underline-offset-2 hover:underline">Learn more</Link></span>
        </p>
      </div>
    </section>
  );
}
