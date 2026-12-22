"use client";

import { useState } from "react";
import Image from "next/image";
import { Button } from "@repo/ui/components/button";
import { Checkbox } from "@repo/ui/components/checkbox";
import { cn } from "@repo/ui/lib/utils";
import { formatPrice } from "@/lib/format-price";
import type { CheckoutPaymentOptions, PaymentChoice } from "./checkout-types";
import { StepActions } from "./step-actions";

interface PaymentStepProps {
  options: CheckoutPaymentOptions;
  currency: string;
  /** Razorpay is open, or the payment is being confirmed; null when not paying. */
  paying: "OPENING" | "CONFIRMING" | null;
  /** Why the last attempt to pay failed. */
  error?: string | null;
  onBack: () => void;
  onPay: (choice: PaymentChoice) => void;
}

/** Deposit (when the departure takes one) or full, the terms, then Razorpay. */
export function PaymentStep({ options: { full, deposit }, currency, paying, error, onBack, onPay }: PaymentStepProps) {
  const [choice, setChoice] = useState<PaymentChoice | null>(deposit ? "DEPOSIT" : "FULL");
  const [accepted, setAccepted] = useState(false);
  const options = [
    ...(deposit ? [{ value: "DEPOSIT" as const, title: "Pay Deposit", note: "Non-refundable after booking. Balance payable before trek start.", amount: deposit.amount }] : []),
    { value: "FULL" as const, title: "Pay in full", note: "Pay once and relax. Your trek is fully confirmed.", amount: full },
  ];

  return (
    <div>
      <h2 className="mb-3 font-bricolage-grotesque text-lg font-bold text-foreground">How do you want to pay?</h2>
      <div role="radiogroup" aria-label="How do you want to pay?" className="flex flex-col gap-3">
        {options.map(({ value, title, note, amount }) => (
          <label key={value} className={cn("flex cursor-pointer items-center gap-3 rounded-xl border bg-white p-4 transition-colors", choice === value ? "border-primary" : "border-zinc-200 hover:border-zinc-300")}>
            <input type="radio" name="payment" value={value} checked={choice === value} onChange={() => setChoice(value)} className="size-5 shrink-0 cursor-pointer appearance-none rounded-full border-2 border-zinc-300 bg-white transition-colors checked:border-primary checked:bg-primary checked:shadow-[inset_0_0_0_3px_white] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary" />
            <span className="min-w-0 space-y-0.5 flex-1">
              <span className="block text-sm font-bold text-foreground">{title}</span>
              <span className="block text-xs italic text-foreground/50">{note}</span>
            </span>
            <span className="text-base font-bold text-foreground">{formatPrice(amount, currency)}</span>
          </label>
        ))}
      </div>
      {choice === "DEPOSIT" && deposit && (
        <div className="mt-3 flex items-center justify-between rounded-xl bg-zinc-100 px-4 py-3.5 text-sm text-foreground">
          <span>Remaining balance (pay before trek start):</span>
          <span className="text-base font-bold">{formatPrice(deposit.remaining, currency)}</span>
        </div>
      )}

      <label className="mt-6 flex cursor-pointer items-center gap-3 rounded-lg border border-zinc-200 bg-white px-3 py-2.5 text-xs text-foreground/70">
        <Checkbox checked={accepted} onCheckedChange={(checked) => setAccepted(checked === true)} className="size-4 rounded border-zinc-400" />
        <span>I have read and accept the <span className="font-semibold text-foreground">terms and conditions</span></span>
      </label>

      <StepActions onBack={paying ? undefined : onBack} error={error}>
        {/* Razorpay's own look: black, with its logo; faded until a choice is made and the terms accepted. */}
        <Button type="button" disabled={!choice || !accepted || paying !== null} onClick={() => choice && onPay(choice)} className="h-11 gap-2 rounded-lg bg-black px-6 text-sm font-medium italic text-white hover:bg-black/85 disabled:opacity-35">
          {paying === "OPENING" ? "Opening Razorpay…" : paying === "CONFIRMING" ? "Confirming your payment…" : <>Pay securely with <Image src="/razorpay-dark.png" alt="Razorpay" width={102} height={22} className="h-5.5 w-auto" /></>}
        </Button>
      </StepActions>
    </div>
  );
}
