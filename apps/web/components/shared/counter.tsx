"use client";

import type { ReactNode } from "react";
import { Minus, Plus } from "lucide-react";

interface CounterProps {
  /** What is counted, e.g. "Adults": names the buttons, and shows on the left unless `children` does. */
  label: string;
  /** Shown on the left instead of the label. */
  children?: ReactNode;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
}

const BUTTON =
  "flex size-8 cursor-pointer items-center justify-center rounded-full text-foreground transition-colors hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:text-zinc-300 disabled:hover:bg-transparent";

/** A small number picked with − and +. */
export function Counter({ label, children, value, onChange, min = 0, max = Infinity }: CounterProps) {
  return (
    <div role="group" aria-label={label} className="flex items-center justify-between gap-4">
      {children ?? <span className="text-sm font-bold text-foreground">{label}</span>}
      <div className="flex items-center gap-1">
        <button type="button" aria-label={`Fewer ${label.toLowerCase()}`} disabled={value <= min} onClick={() => onChange(value - 1)} className={BUTTON}>
          <Minus className="size-4" strokeWidth={2.5} />
        </button>
        <span aria-live="polite" className="min-w-6 text-center text-base font-bold tabular-nums text-foreground">{value}</span>
        <button type="button" aria-label={`More ${label.toLowerCase()}`} disabled={value >= max} onClick={() => onChange(value + 1)} className={BUTTON}>
          <Plus className="size-4" strokeWidth={2.5} />
        </button>
      </div>
    </div>
  );
}
