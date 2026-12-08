import Link from "next/link";
import { CalendarDays, CalendarClock, Footprints, Users, Wallet } from "lucide-react";
import { StatCard } from "./stat-card";
import { RevenueChart } from "./revenue-chart";
import { PendingBookings } from "./pending-bookings";
import { ActiveTrekCard } from "./active-trek-card";
import { ACTIVE_TREKS, DASHBOARD_STATS } from "./dashboard-data";
import { getServerSession } from "@/lib/auth/server-session";

const STAT_ICONS = { earnings: Wallet, treks: Footprints, pending: CalendarClock, trekkers: Users } as const;

/** Vendor dashboard (proof of concept: placeholder data, no API). */
export async function Dashboard() {
  const session = await getServerSession();
  const firstName = session?.user.name?.split(" ")[0] ?? "there";
  const today = new Date().toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" });

  return (
        <main className="mx-auto w-full max-w-310 px-6 py-8">
          <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="font-bricolage-grotesque text-3xl font-bold text-foreground">Welcome back, {firstName}</h1>
              <p className="text-sm text-primary">Here is your trekking overview for today.</p>
            </div>
            <span className="flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-sm text-primary">
              <CalendarDays className="size-4" />
              {today}
            </span>
          </div>

          <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {DASHBOARD_STATS.map((stat) => (
              <StatCard key={stat.key} icon={STAT_ICONS[stat.key as keyof typeof STAT_ICONS]} label={stat.label} value={stat.value} badge={stat.badge} />
            ))}
          </div>

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1fr_300px]">
            <div className="flex min-w-0 flex-col gap-5">
              <RevenueChart />
              <section>
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-base font-bold text-foreground">Active Treks</h2>
                  <Link href="/treks" className="text-sm font-semibold text-primary hover:underline">
                    View All
                  </Link>
                </div>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {ACTIVE_TREKS.map((trek) => (
                    <ActiveTrekCard key={trek.id} {...trek} />
                  ))}
                </div>
              </section>
            </div>
            <PendingBookings />
          </div>
        </main>
  );
}
