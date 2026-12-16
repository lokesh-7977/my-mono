"use client";

import { useState } from "react";
import { format } from "date-fns";
import { Ban, Pencil } from "lucide-react";
import { Badge } from "@repo/ui/components/badge";
import { Button } from "@repo/ui/components/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@repo/ui/components/select";
import { useDepartures } from "@/api/package/package.services";
import type { Departure, DepartureState } from "@/api/package/package.types";
import { ListPager } from "@/components/shared/list-pager";
import StepLoading from "@/components/shared/step-loading";
import { CancelDepartureDialog, EditPriceDialog } from "./departure-dialogs";
import { bookedSeats, DEPARTURE_STATE, formatPrice, isUpcoming } from "./departure-utils";

const PAGE_SIZE = 10;
const STATES = Object.keys(DEPARTURE_STATE) as DepartureState[];
const HEADINGS = ["Date", "Trekkers", "Total seats", "Per person", "Status"];

/** Why a departure can't be cancelled here, or null. The API neither refunds nor tells trekkers (my-activities-checklist.md §3). */
function cancelBlocker(departure: Departure, pending: number | undefined) {
  if (pending === undefined) return "its bookings aren't loaded";
  return bookedSeats(departure) > 0 || pending > 0 ? "it has bookings" : null;
}

interface DepartureRowProps {
  departure: Departure;
  /** Its unpaid bookings; undefined while unknown. */
  pending: number | undefined;
  onEditPrice: () => void;
  onCancel: () => void;
}

function DepartureRow({ departure, pending, onEditPrice, onCancel }: DepartureRowProps) {
  const { label, className } = DEPARTURE_STATE[departure.displayStatus];
  const date = format(new Date(departure.startDate), "MMM d, yyyy");
  const blocker = cancelBlocker(departure, pending);
  const cancelLabel = blocker ? `Can't cancel ${date}: ${blocker}` : `Cancel ${date}`;
  return (
    <tr className="font-medium text-foreground">
      <td className="px-4 py-3.5">{date}</td>
      <td className="px-4 py-3.5">
        {bookedSeats(departure)}
        {!!pending && <span className="ml-1.5 text-xs text-orange-600">+{pending} unpaid</span>}
      </td>
      <td className="px-4 py-3.5">{departure.maxParticipants}</td>
      <td className="px-4 py-3.5">{formatPrice(departure)}</td>
      <td className="px-4 py-3.5"><Badge className={className}>{label}</Badge></td>
      <td className="px-4 py-2">
        {isUpcoming(departure) && (
          <div className="flex justify-end gap-1">
            <Button type="button" variant="ghost" size="icon" title="Change price" aria-label={`Change the price for ${date}`} onClick={onEditPrice}>
              <Pencil className="size-4" />
            </Button>
            {/* The title is on a wrapper: a disabled button doesn't show its own. */}
            <span title={cancelLabel}>
              <Button type="button" variant="ghost" size="icon" disabled={blocker !== null} aria-label={cancelLabel} onClick={onCancel}>
                <Ban className="size-4 text-destructive" />
              </Button>
            </span>
          </div>
        )}
      </td>
    </tr>
  );
}

interface DeparturesTableProps {
  packageId: string;
  /** Unpaid bookings per departure id; undefined while unknown, which blocks cancelling. */
  pendingByDeparture: Record<string, number> | undefined;
}

/** Every departure, upcoming ones first, with the changes a vendor can make after publishing. */
export function DeparturesTable({ packageId, pendingByDeparture }: DeparturesTableProps) {
  const departures = useDepartures(packageId);
  const [state, setState] = useState<DepartureState | "ALL">("ALL");
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState<{ kind: "price" | "cancel"; departure: Departure } | null>(null);
  const closeDialog = () => setDialog(null);

  // The API sorts by date: the next ones first, then the rest from the latest back.
  const all = departures.data ?? [];
  const sorted = [...all.filter(isUpcoming), ...all.filter((departure) => !isUpcoming(departure)).reverse()];
  const matching = sorted.filter((departure) => state === "ALL" || departure.displayStatus === state);
  // Cancelling under a filter can empty the last page.
  const current = Math.min(page, Math.max(1, Math.ceil(matching.length / PAGE_SIZE)));
  const rows = matching.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  return (
    <section className="overflow-hidden rounded-2xl border border-zinc-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 p-4">
        <h2 className="text-lg font-bold text-foreground">Departures</h2>
        <Select
          value={state}
          onValueChange={(value) => {
            setState(value as DepartureState | "ALL");
            setPage(1);
          }}
        >
          <SelectTrigger aria-label="Filter by status" className="h-10! min-w-36 cursor-pointer rounded-full border border-border bg-white px-4 text-sm font-medium text-foreground">
            <span className="flex gap-1">Status: <SelectValue /></span>
          </SelectTrigger>
          <SelectContent position="popper">
            <SelectItem value="ALL">All</SelectItem>
            {STATES.map((value) => <SelectItem key={value} value={value}>{DEPARTURE_STATE[value].label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {departures.isPending ? (
        <StepLoading label="Loading departures…" />
      ) : departures.isError ? (
        <div role="alert" className="flex flex-col items-center gap-4 px-4 py-16 text-center">
          <p className="text-sm text-danger-red">{departures.error.message}</p>
          <Button type="button" variant="outline" onClick={() => void departures.refetch()} disabled={departures.isFetching} className="h-10 px-4">Try again</Button>
        </div>
      ) : rows.length === 0 ? (
        <p className="px-4 py-16 text-center text-sm text-foreground/60">
          {all.length ? "No departures with this status." : "No departures yet. Trekkers can't book until there is one."}
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-180 text-left text-sm">
            <thead className="border-b border-zinc-200 bg-surface text-xs uppercase tracking-wide text-foreground/60">
              <tr>
                {HEADINGS.map((heading) => <th key={heading} scope="col" className="px-4 py-3 font-semibold">{heading}</th>)}
                <th scope="col" className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {rows.map((departure) => (
                <DepartureRow
                  key={departure.id}
                  departure={departure}
                  pending={pendingByDeparture && (pendingByDeparture[departure.id] ?? 0)}
                  onEditPrice={() => setDialog({ kind: "price", departure })}
                  onCancel={() => setDialog({ kind: "cancel", departure })}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
      <ListPager page={current} pageSize={PAGE_SIZE} shown={rows.length} total={matching.length} onPageChange={setPage} />
      {dialog?.kind === "price" && <EditPriceDialog packageId={packageId} departure={dialog.departure} onClose={closeDialog} />}
      {dialog?.kind === "cancel" && <CancelDepartureDialog packageId={packageId} departure={dialog.departure} onClose={closeDialog} />}
    </section>
  );
}
