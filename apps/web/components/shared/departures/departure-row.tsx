import Image from "next/image";
import Link from "next/link";
import { CalendarDays, Users } from "lucide-react";
import { cn } from "@repo/ui/lib/utils";
import type { UpcomingDeparture } from "@/api/package/package.types";
import { DIFFICULTY_LABEL } from "@/lib/difficulty";
import { formatDateRange } from "@/lib/format-date";
import { formatPrice } from "@/lib/format-price";

/** Seats at or below this read as urgent (green), matching the "Almost Full" badge rule. */
const FEW_SEATS = 5;

/** One departure: thumbnail, title, dates, difficulty, seats and price. */
export function DepartureRow({ departure, href }: { departure: UpcomingDeparture; href?: string }) {
    const fewSeats = departure.availableSeats > 0 && departure.availableSeats <= FEW_SEATS;

    const content = (
        <>
            <div className="relative size-20 shrink-0 overflow-hidden rounded-lg bg-zinc-100">
                {departure.image && <Image src={departure.image} alt={departure.title} fill sizes="80px" className="object-cover" />}
            </div>

            <div className="min-w-0 flex-1">
                <h3 className="truncate text-base font-bold text-foreground">{departure.title}</h3>
                <p className="mt-1 flex items-center gap-1.5 text-xs text-foreground/50">
                    <CalendarDays className="size-3.5" />
                    {formatDateRange(departure.startDate, departure.endDate)}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-3">
                    {departure.difficulty && (
                        <span className="rounded-md bg-zinc-100 px-2 py-0.5 text-xs font-medium text-foreground/70">
                            {DIFFICULTY_LABEL[departure.difficulty]}
                        </span>
                    )}
                    <span className={cn("flex items-center gap-1 text-xs", fewSeats ? "font-semibold text-emerald-600" : "text-foreground/50")}>
                        <Users className="size-3.5" />
                        {departure.availableSeats} spots left
                    </span>
                </div>
            </div>

            {departure.price != null && (
                <div className="shrink-0 self-start text-right">
                    <p className="text-lg font-bold text-foreground">{formatPrice(departure.price)}</p>
                    <p className="text-xs text-foreground/50">per person</p>
                </div>
            )}
        </>
    );

    const className = "flex items-center gap-4 rounded-xl border border-zinc-200 p-3 transition-colors";
    return href ? (
        <Link href={href} className={cn(className, "hover:border-primary")}>
            {content}
        </Link>
    ) : (
        <div className={className}>{content}</div>
    );
}
