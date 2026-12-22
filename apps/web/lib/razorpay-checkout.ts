"use client";

/** What Razorpay's checkout hands back when a payment succeeds. */
export interface RazorpaySuccess {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

interface RazorpayOptions {
  key: string;
  order_id: string;
  currency: string;
  name: string;
  description?: string;
  prefill?: { name?: string; email?: string; contact?: string };
  theme?: { color?: string };
  handler: (response: RazorpaySuccess) => void;
  modal?: { ondismiss?: () => void };
}

interface RazorpayInstance {
  open: () => void;
  on: (event: "payment.failed", callback: (response: { error: { description?: string } }) => void) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => RazorpayInstance;
  }
}

const SCRIPT = "https://checkout.razorpay.com/v1/checkout.js";
let loading: Promise<void> | null = null;

/** Loads Razorpay's checkout script once, on first use, so pages that never pay don't download it. */
function loadRazorpay(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  loading ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      loading = null;
      script.remove();
      reject(new Error("Couldn't load Razorpay. Check your connection and try again."));
    };
    document.body.appendChild(script);
  });
  return loading;
}

export type RazorpayOutcome = { status: "PAID"; response: RazorpaySuccess } | { status: "CLOSED" } | { status: "FAILED"; message: string };

/**
 * Opens Razorpay's checkout for an order and settles once: paid, closed by the trekker, or failed.
 * A failed attempt keeps Razorpay open for a retry, so the failure is reported only when it is then closed.
 */
export async function openRazorpay(options: Omit<RazorpayOptions, "handler" | "modal">): Promise<RazorpayOutcome> {
  await loadRazorpay();
  const Razorpay = window.Razorpay;
  if (!Razorpay) throw new Error("Couldn't load Razorpay. Please try again.");
  return new Promise<RazorpayOutcome>((resolve) => {
    let failure: string | null = null;
    const checkout = new Razorpay({
      ...options,
      handler: (response) => resolve({ status: "PAID", response }),
      modal: { ondismiss: () => resolve(failure ? { status: "FAILED", message: failure } : { status: "CLOSED" }) },
    });
    checkout.on("payment.failed", ({ error }) => {
      failure = error.description || "The payment didn't go through.";
    });
    checkout.open();
  });
}
