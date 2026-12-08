import Image from "next/image";
import { CalendarDays } from "lucide-react";
import { cn } from "@repo/ui/lib/utils";

interface ActiveTrekCardProps {
  name: string;
  dates: string;
  booked: number;
  capacity: number;
  image: string;
}

/** Over half full reads as "Filling Fast". */
const FILLING_FAST = 0.5;

export function ActiveTrekCard({ name, dates, booked, capacity, image }: ActiveTrekCardProps) {
  const ratio = booked / capacity;
  const fillingFast = ratio >= FILLING_FAST;

  return (
    <article className="flex gap-3 rounded-xl border border-zinc-200 bg-white p-2.5">
      <div className="relative h-18 w-18 shrink-0 overflow-hidden rounded-lg bg-zinc-100">
        <Image src={image} alt={name} fill sizes="72px" className="object-cover" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <h3 className="truncate text-sm font-bold text-foreground">{name}</h3>
        <p className="mt-0.5 flex items-center gap-1 text-xs text-primary">
          <CalendarDays className="size-3" />
          {dates}
        </p>
        <div className="mt-auto flex items-center justify-between text-xs">
          <span className="font-medium text-foreground">
            {booked}/{capacity} Booked
          </span>
          <span className={cn("font-medium", fillingFast ? "text-orange-500" : "text-primary")}>{fillingFast ? "Filling Fast" : "Open"}</span>
        </div>
        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-zinc-200">
          <div className="h-full rounded-full bg-primary" style={{ width: `${Math.round(ratio * 100)}%` }} />
        </div>
      </div>
    </article>
  );
}
