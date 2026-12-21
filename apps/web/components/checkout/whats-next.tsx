import type { ReactNode } from "react";
import { ArrowRight, BellRing, FileText, ListChecks, Activity } from "lucide-react";
import type { CheckoutTrip } from "./checkout-types";

/** A Google Calendar link for the trek's days (all-day event, end date exclusive). */
function calendarLink({ packageTitle, startDate, endDate }: CheckoutTrip) {
  const ymd = (iso: string, addDays = 0) => {
    const date = new Date(iso);
    date.setUTCDate(date.getUTCDate() + addDays);
    return date.toISOString().slice(0, 10).replaceAll("-", "");
  };
  const params = new URLSearchParams({ action: "TEMPLATE", text: packageTitle, dates: `${ymd(startDate)}/${ymd(endDate, 1)}` });
  return `https://calendar.google.com/calendar/render?${params}`;
}

interface NextItem {
  icon: ReactNode;
  title: string;
  action: string;
  /** null: not available yet. */
  href: string | null;
}

/** After booking: what the trekker can do next. */
export function WhatsNext({ trip }: { trip: CheckoutTrip }) {
  const items: NextItem[] = [
    { icon: <FileText className="size-4" />, title: "Download Itinerary", action: "Download PDF", href: null },
    { icon: <BellRing className="size-4" />, title: "Set up Reminders", action: "Add to Google Calendar", href: calendarLink(trip) },
    { icon: <ListChecks className="size-4" />, title: "Packing Checklist", action: "Download PDF", href: null },
    { icon: <Activity className="size-4" />, title: "Trek Preparation Tips", action: "View Tips", href: null },
  ];

  return (
    <section aria-labelledby="whats-next">
      <h3 id="whats-next" className="mb-2 text-sm font-bold text-foreground">What&apos;s Next?</h3>
      <ul className="flex flex-col gap-2">
        {items.map(({ icon, title, action, href }) => {
          const body = (
            <>
              <span className="text-foreground/70">{icon}</span>
              <span className="flex-1 text-sm font-semibold text-foreground">{title}</span>
              <span className="text-xs font-semibold text-primary underline underline-offset-2">{action}</span>
              <ArrowRight className="size-4 text-primary" />
            </>
          );
          const box = "flex items-center gap-2.5 rounded-lg border border-primary/40 bg-primary/5 px-3 py-2.5";
          return (
            <li key={title}>
              {href ? (
                <a href={href} target="_blank" rel="noreferrer" className={`${box} transition-colors hover:border-primary`}>{body}</a>
              ) : (
                // Not built yet (itinerary and packing PDFs, preparation tips).
                <span aria-disabled title="Coming soon" className={`${box} cursor-not-allowed opacity-60`}>{body}</span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
