import { cn } from "@repo/ui/lib/utils";
import { CHECKOUT_STEPS, type CheckoutStep } from "./checkout-types";

/** Each step's column; the track runs between the first and last column's centres, through the middle of the dots (size-7, so top-3.5). */
const STEP_WIDTH = "w-24";
const TRACK_INSET = "inset-x-12";

/** Personal Info → Payment → Receipt, as in the design: ringed dots on a line that fills up to the current step. */
export function CheckoutStepper({ current }: { current: CheckoutStep }) {
  const index = CHECKOUT_STEPS.findIndex(({ step }) => step === current);
  // Filled up to the current step's dot, no further.
  const filled = index / (CHECKOUT_STEPS.length - 1);

  return (
    <div className="rounded-2xl border border-slate-200/70 bg-white px-4 pt-4 pb-3 sm:px-6">
      <ol aria-label="Checkout steps" className="relative flex justify-between">
        <span aria-hidden className={cn("absolute top-3.5 h-1.5 -translate-y-1/2 rounded-full bg-zinc-100", TRACK_INSET)}>
          <span className="block h-full rounded-full bg-primary transition-[width] duration-500 ease-out" style={{ width: `${filled * 100}%` }} />
        </span>
        {CHECKOUT_STEPS.map(({ step, label }, position) => {
          const reached = position <= index;
          return (
            <li key={step} aria-current={position === index ? "step" : undefined} className={cn("relative flex flex-col items-center gap-2.5", STEP_WIDTH)}>
              <span className={cn("flex size-7 items-center justify-center rounded-full", reached ? "bg-primary/20" : "bg-zinc-100")}>
                <span className={cn("size-4 rounded-full", reached ? "bg-primary" : "bg-linear-to-b from-slate-300 to-slate-400")} />
              </span>
              <span className={cn("text-xs font-medium", position === index ? "text-foreground" : "text-foreground/60")}>{label}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
