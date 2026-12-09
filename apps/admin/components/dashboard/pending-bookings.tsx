import Image from "next/image";
import { Check, X } from "lucide-react";
import { PENDING_BOOKINGS } from "./dashboard-data";

const initials = (name: string) =>
  name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

export function PendingBookings() {
  return (
    <section className="flex h-full flex-col rounded-xl border border-zinc-200 bg-white">
      <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-4">
        <h2 className="text-base font-bold text-foreground">Pending Bookings</h2>
        <span className="rounded-full bg-orange-100 px-2 py-0.5 text-caption font-semibold text-orange-600">{PENDING_BOOKINGS.length} New</span>
      </div>

      <ul className="flex-1 divide-y divide-zinc-200">
        {PENDING_BOOKINGS.map((booking) => (
          <li key={booking.id} className="flex items-start gap-3 px-4 py-4">
            {booking.avatarUrl ? (
              <Image src={booking.avatarUrl} alt={booking.name} width={36} height={36} className="size-9 shrink-0 rounded-full object-cover" />
            ) : (
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-600">{initials(booking.name)}</span>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-foreground">{booking.name}</p>
              <p className="truncate text-xs text-primary">{booking.trek}</p>
              <p className="mt-1 text-xs text-zinc-500">
                {booking.amount.toLocaleString("en-IN")} • {booking.seats} {booking.seats === 1 ? "Seat" : "Seats"}
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <button type="button" aria-label={`Accept ${booking.name}`} className="flex size-7 cursor-pointer items-center justify-center rounded-full bg-primary/10 text-primary hover:bg-primary/20">
                <Check className="size-3.5" />
              </button>
              <button type="button" aria-label={`Decline ${booking.name}`} className="flex size-7 cursor-pointer items-center justify-center rounded-full bg-destructive/10 text-destructive hover:bg-destructive/20">
                <X className="size-3.5" />
              </button>
            </div>
          </li>
        ))}
      </ul>

      <button type="button" className="cursor-pointer border-t border-zinc-200 py-4 text-sm font-semibold text-foreground hover:bg-zinc-50">
        View all pending requests
      </button>
    </section>
  );
}
