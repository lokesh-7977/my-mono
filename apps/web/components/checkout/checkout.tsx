"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import type { Trekkers } from "@/components/trek/package-details/edit-trekkers-dialog";
import type { ChildPolicy } from "@/lib/child-policy";
import { SAMPLE_TRIP, samplePrices } from "./checkout-sample";
import { CheckoutStepper } from "./checkout-stepper";
import type { CheckoutReceipt, CheckoutStep, ContactInfo, PaymentChoice } from "./checkout-types";
import { OrderSummary } from "./order-summary";
import { PaymentStep } from "./payment-step";
import { PersonalInfoStep } from "./personal-info-step";
import { PriceSummary } from "./price-summary";
import { ReceiptStep } from "./receipt-step";
import { WhatsNext } from "./whats-next";

/** TEMPORARY, until the checkout loads the booking: sample ages and group limit. */
const SAMPLE_POLICY: ChildPolicy = { allowed: true, minAge: 5, maxAge: 12 };
const SAMPLE_MAX_TREKKERS = 20;

/**
 * Personal Info → Payment → Receipt, with the order and price summary beside each step.
 * UI only for now: it shows sample data and "pays" without Razorpay; the booking API is wired next.
 */
export function Checkout() {
  const router = useRouter();
  const [step, setStep] = useState<CheckoutStep>("PERSONAL_INFO");
  const [trekkers, setTrekkers] = useState<Trekkers>({ adults: 2, children: 1 });
  const [contact, setContact] = useState<ContactInfo | null>(null);
  const [paying, setPaying] = useState(false);
  const [receipt, setReceipt] = useState<CheckoutReceipt | null>(null);
  const trip = SAMPLE_TRIP;
  const prices = samplePrices(trekkers.adults, trekkers.children);

  const show = (next: CheckoutStep) => {
    setStep(next);
    window.scrollTo({ top: 0 });
  };

  /** Leave checkout for the trek, from any step but the receipt (it is paid). */
  const leave = step === "RECEIPT" ? null : () => router.back();

  const pay = (choice: PaymentChoice) => {
    setPaying(true);
    // TEMPORARY: stands in for Razorpay's checkout and the payment check.
    setTimeout(() => {
      const paid = choice === "FULL" ? prices.total : prices.deposit;
      const dueBy = new Date(new Date(trip.startDate).getTime() - 6 * 24 * 60 * 60 * 1000).toISOString();
      setReceipt({ orderNumber: "ST5678", paidAt: new Date().toISOString(), paymentMethod: "Card", paid, balance: choice === "FULL" ? null : { amount: prices.total - paid, dueBy } });
      setPaying(false);
      show("RECEIPT");
    }, 800);
  };

  return (
    <div className="mx-auto grid w-full max-w-6xl grid-cols-1 gap-6 px-4 pb-10 lg:grid-cols-[1fr_420px] lg:gap-5">
      {/* For screen readers and search engines; the design shows no page title. */}
      <h1 className="sr-only">Checkout</h1>
      {/* A quiet way out of checkout, back to the trek. The receipt has none: it is paid. */}
      <div className="flex min-h-7 items-center col-span-full">
        {leave && (
          <button type="button" onClick={leave} className="-ml-1 group flex cursor-pointer items-center gap-1.5 rounded-md px-1 py-0.5 text-sm font-medium text-foreground/60 transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary">
            <ArrowLeft className="size-4 group-hover:-translate-x-1 transition-transform duration-300 ease-in-out" />
            Back to trek
          </button>
        )}
      </div>
      <div className="flex min-w-0 flex-col gap-5 ">
        <CheckoutStepper current={step} />
        {step === "PERSONAL_INFO" && (
          <PersonalInfoStep
            initial={contact ?? {}}
            onNext={(entered) => {
              setContact(entered);
              show("PAYMENT");
            }}
          />
        )}
        {step === "PAYMENT" && <PaymentStep prices={prices} paying={paying} onBack={() => show("PERSONAL_INFO")} onPay={pay} />}
        {step === "RECEIPT" && receipt && contact && <ReceiptStep receipt={receipt} contact={contact} currency={prices.currency} />}
      </div>

      <aside className="flex flex-col gap-4">
        {/* <h2 className="font-bricolage-grotesque text-lg font-bold text-foreground">Order Summary</h2> */}
        {/* Who is going can change until it is paid for. */}
        <OrderSummary trip={trip} trekkers={trekkers} onTrekkersChange={step === "RECEIPT" ? null : setTrekkers} maxTrekkers={SAMPLE_MAX_TREKKERS} childPolicy={SAMPLE_POLICY} />
        <PriceSummary prices={prices} />
        {step === "RECEIPT" && <WhatsNext trip={trip} />}
      </aside>
    </div>
  );
}
