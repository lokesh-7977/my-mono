import { cn } from "@repo/ui/lib/utils";
import { OutlineLink } from "@/components/shared/outline-link";
import type { UpcomingDeparture } from "@/api/package/package.types";
import { DepartureRow } from "./departure-row";

interface UpcomingDeparturesProps {
    departures: UpcomingDeparture[];
    title?: string;
    /** Total open departures, for "Show all N upcoming treks"; defaults to the list length. */
    total?: number;
    viewAllHref?: string;
    /** Link each row to its package page. */
    hrefFor?: (departure: UpcomingDeparture) => string | undefined;
    className?: string;
}

/** List of open departures with a "show all" link; hidden when there are none. */
export function UpcomingDepartures({
    departures,
    title = "Upcoming Departures",
    total = departures.length,
    viewAllHref,
    hrefFor,
    className,
}: UpcomingDeparturesProps) {
    if (!departures.length) return null;

    return (
        <section className={cn("py-10", className)}>
            <h2 className="mb-5 text-xl font-bold text-foreground">{title}</h2>

            <div className="flex flex-col gap-3">
                {departures.map((departure) => (
                    <DepartureRow key={departure.scheduleId} departure={departure} href={hrefFor?.(departure)} />
                ))}
            </div>

            {viewAllHref && (
                <OutlineLink href={viewAllHref} className="mt-5">
                    Show all {total} upcoming treks
                </OutlineLink>
            )}
        </section>
    );
}
