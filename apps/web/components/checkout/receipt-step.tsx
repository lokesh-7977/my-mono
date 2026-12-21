"use client";

import { useState } from "react";
import { format } from "date-fns";
import { ArrowRight, Check, ChevronDown } from "lucide-react";
import { Button } from "@repo/ui/components/button";
import { cn } from "@repo/ui/lib/utils";
import { formatPrice } from "@/lib/format-price";
import type { CheckoutReceipt, ContactInfo } from "./checkout-types";

interface ReceiptStepProps {
  receipt: CheckoutReceipt;
  contact: ContactInfo;
  currency: string;
}

/** After paying: what was paid, what is still due, and the details the booking was made with. */
export function ReceiptStep({ receipt, contact, currency }: ReceiptStepProps) {
  const [detailsOpen, setDetailsOpen] = useState(true);
  const { balance } = receipt;
  const facts = [
    ["Order Number", receipt.orderNumber],
    ["Date", format(new Date(receipt.paidAt), "dd MMM, yyyy")],
    ["Payment Method", receipt.paymentMethod],
    ["Paid", formatPrice(receipt.paid, currency)],
  ];
  const details: [string, string][] = [
    ["First name", contact.firstName],
    ["Last name", contact.lastName],
    ["Email", contact.email],
    ["Phone", contact.phone],
    ["Address", contact.address],
    ["City", contact.city],
    ["State", contact.state],
    ["Pin code", contact.pinCode],
  ];

  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-xl border border-zinc-200 bg-white p-5" aria-live="polite">
        <div className="flex items-start gap-4">
          <span className="flex size-14 shrink-0 items-center justify-center rounded-full border-2 border-primary text-primary">
            <Check className="size-7" strokeWidth={2.5} />
          </span>
          <div>
            <h2 className="font-bricolage-grotesque text-lg font-bold text-foreground">{contact.firstName}, your slot is reserved!</h2>
            <p className="mt-1 text-sm text-foreground/60">
              {balance ? "We've received your deposit. Your trek slot is secured, and the remaining balance can be paid anytime before the trek starts." : "We've received your payment. Your trek is fully confirmed."}
            </p>
            <p className="mt-1.5 text-sm font-semibold text-foreground">🎒 You&apos;re officially going to the mountains!</p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200 pt-3 text-sm">
          <span className="text-foreground/60">Your booking details were sent to your registered email.</span>
          <span className="font-semibold text-primary">{contact.email}</span>
        </div>
      </section>

      <dl className="grid grid-cols-2 gap-3 rounded-xl border border-dashed border-primary/50 bg-white p-4 sm:grid-cols-4">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-foreground/60">{label}:</dt>
            <dd className="text-sm font-semibold text-primary">{value}</dd>
          </div>
        ))}
      </dl>

      {balance && (
        <p className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-700">
          <span>Next payment of {formatPrice(balance.amount, currency)} due by:</span>
          <span className="font-bold">
            {format(new Date(balance.dueBy), "dd MMM, yyyy")} <span className="font-normal italic">(before trek start)</span>
          </span>
        </p>
      )}

      <section className="rounded-xl border border-zinc-200 bg-white">
        <button type="button" onClick={() => setDetailsOpen(!detailsOpen)} aria-expanded={detailsOpen} className="flex w-full cursor-pointer items-center justify-between px-4 py-3.5 text-left">
          <h3 className="text-base font-bold text-foreground">Your Information</h3>
          <ChevronDown className={cn("size-4.5 text-foreground/60 transition-transform", detailsOpen && "rotate-180")} />
        </button>
        {detailsOpen && (
          <dl className="border-t border-zinc-200 px-4 text-sm">
            {details.map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4 border-b border-zinc-100 py-3">
                <dt className="text-foreground/60">{label}</dt>
                <dd className="text-right font-medium text-foreground">{value}</dd>
              </div>
            ))}
            {contact.message && (
              <div className="py-3">
                <dt className="mb-1 text-foreground/60">Special Requirement</dt>
                <dd className="whitespace-pre-line text-foreground">{contact.message}</dd>
              </div>
            )}
          </dl>
        )}
      </section>

      {/* TODO: link to the trekker's bookings page once it exists; until then it shows where it will go and does nothing. */}
      <Button type="button" aria-disabled title="Coming soon" className="h-11 self-end rounded-lg px-6 font-bold">
        Booking History <ArrowRight />
      </Button>
    </div>
  );
}
