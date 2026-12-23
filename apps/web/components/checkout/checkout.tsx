"use client";

import { useEffect, useState, type ComponentProps } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getCurrentUser } from "@/api/auth/auth.api";
import type { AuthUser, CurrentUser } from "@/api/auth/auth.types";
import { createBooking, getBookingPaymentOptions, getBookingSummary, updateBookingContactInfo } from "@/api/booking/booking.api";
import type { BookingPaymentSummary } from "@/api/booking/booking.types";
import { createPaymentOrder, verifyPayment } from "@/api/payment/payment.api";
import type { PackageSchedule } from "@/api/package/package.types";
import { Skeleton } from "@/components/shared/skeleton";
import { EditTrekkersDialog, type Trekkers } from "@/components/trek/package-details/edit-trekkers-dialog";
import { useAuth } from "@/lib/auth/auth-context";
import type { ChildPolicy } from "@/lib/child-policy";
import { checkoutHref, type CheckoutChoice } from "@/lib/checkout-href";
import { openRazorpay } from "@/lib/razorpay-checkout";
import { checkoutPrices } from "./checkout-from-package";
import { CheckoutStepper } from "./checkout-stepper";
import type { CheckoutPaymentOptions, CheckoutReceipt, CheckoutStep, CheckoutTrip, ContactInfo, PaymentChoice } from "./checkout-types";
import { LoginGate } from "./login-gate";
import { OrderSummary } from "./order-summary";
import { PaymentStep } from "./payment-step";
import { PersonalInfoStep } from "./personal-info-step";
import { PriceSummary } from "./price-summary";
import { ReceiptStep } from "./receipt-step";
import { WhatsNext } from "./whats-next";

const fromAccount = ({ name, email }: AuthUser, profile: CurrentUser | null): Partial<ContactInfo> => {
  const [firstName = "", ...rest] = (name ?? "").trim().split(/\s+/);
  return {
    firstName, lastName: rest.join(" "), email,
    phone: profile?.phone ?? undefined,
    address: profile?.address ?? undefined,
    city: profile?.city ?? undefined,
    state: profile?.state ?? undefined,
    country: profile?.country ?? undefined,
    pinCode: profile?.pinCode ?? undefined,
  };
};

function AccountPersonalInfo({ user, ...props }: Omit<ComponentProps<typeof PersonalInfoStep>, "initial"> & { user: AuthUser }) {
  const { currentSession } = useAuth();
  const [profile, setProfile] = useState<CurrentUser | null>();
  useEffect(() => {
    let active = true;
    async function load() {
      const session = await currentSession();
      return session?.user.email === user.email ? getCurrentUser(session.accessToken) : null;
    }
    load().catch(() => null).then((result) => {
      if (active) setProfile(result);
    });
    return () => { active = false; };
  }, [currentSession, user.email]);

  if (profile === undefined) return <Skeleton className="h-96 w-full rounded-xl" />;
  return <PersonalInfoStep {...props} initial={fromAccount(user, profile)} />;
}

const errorText = (error: unknown) => (error instanceof Error && error.message ? error.message : "Something went wrong. Please try again.");

/** How long to wait for Razorpay's webhook to confirm the booking after a verified payment, and how often to look. */
const CONFIRM_WAIT_MS = 30_000;
const CONFIRM_EVERY_MS = 2_000;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** A booking made at Proceed To Payment, and how it can be paid. */
interface Order {
  bookingId: string;
  options: CheckoutPaymentOptions;
}

interface CheckoutProps {
  choice: CheckoutChoice;
  trip: Omit<CheckoutTrip, "trekkers">;
  /** The date being booked, for its prices and seats left. */
  departure: PackageSchedule;
  childPolicy: ChildPolicy;
}

/**
 * Personal Info → Payment → Receipt, with the order and price summary beside each step. Nothing is booked until
 * Proceed To Payment, which books the date for the group with the trekker's details. The trekkers can change until
 * the trekker goes to pay; after booking, a change books again (the API can't change a booking's trekkers yet, and
 * an unpaid booking holds no seat).
 */
export function Checkout({ choice, trip, departure, childPolicy }: CheckoutProps) {
  const router = useRouter();
  const { currentSession } = useAuth();
  const [step, setStep] = useState<CheckoutStep>("PERSONAL_INFO");
  const [trekkers, setTrekkers] = useState<Trekkers>({ adults: choice.adults, children: choice.children });
  const [editingTrekkers, setEditingTrekkers] = useState(false);
  const [contact, setContact] = useState<ContactInfo | null>(null);
  const [order, setOrder] = useState<Order | null>(null);
  const [booking, setBooking] = useState(false);
  const [bookError, setBookError] = useState<string | null>(null);
  /** While paying: Razorpay is open, or the payment went through and the booking is being confirmed. */
  const [paying, setPaying] = useState<"OPENING" | "CONFIRMING" | null>(null);
  const [payError, setPayError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<CheckoutReceipt | null>(null);
  const prices = checkoutPrices(departure, trekkers);
  const fullTrip: CheckoutTrip = { ...trip, trekkers };
  // Who is going can change until the trekker goes to pay.
  const locked = paying !== null || receipt !== null;

  const show = (next: CheckoutStep) => {
    setStep(next);
    window.scrollTo({ top: 0 });
  };

  /** Leave checkout for the trek, from any step but the receipt (it is paid). */
  const leave = step === "RECEIPT" ? null : () => router.back();

  /** Book the date for this group with these details, then ask how it can be paid. */
  const book = async (details: ContactInfo, group: Trekkers) => {
    setBooking(true);
    setBookError(null);
    setOrder(null);
    try {
      const session = await currentSession();
      if (!session) throw new Error("Please log in again.");
      const token = session.accessToken;
      const { id } = await createBooking({ scheduleId: departure.id, adultCount: group.adults, childCount: group.children, ...(group.children > 0 && { guardianConfirmed: true }) }, token);
      const { message, ...required } = details;
      await updateBookingContactInfo(id, { ...required, ...(message && { message }) }, token);
      const { paymentOptions } = await getBookingPaymentOptions(id, token);
      const { deposit } = paymentOptions;
      setOrder({
        bookingId: id,
        options: {
          full: paymentOptions.full.amount,
          deposit: deposit.available && deposit.amount !== null && deposit.remainingAmount !== null && deposit.balanceDueDate ? { amount: deposit.amount, remaining: deposit.remainingAmount, dueBy: deposit.balanceDueDate } : null,
        },
      });
      setContact(details);
      show("PAYMENT");
    } catch (error) {
      setBookError(errorText(error));
      // Booking again failed (a change on the payment step): fix it from the details.
      show("PERSONAL_INFO");
    } finally {
      setBooking(false);
    }
  };

  const changeTrekkers = (group: Trekkers) => {
    setTrekkers(group);
    // The address keeps the choice, so a reload shows the same group.
    // A history entry update, not a navigation: nothing on the page needs loading again.
    window.history.replaceState(null, "", checkoutHref({ packageId: choice.packageId, scheduleId: departure.id, ...group }));
    // Already booked for the old group: book again for the new one.
    if (order && contact) void book(contact, group);
  };

  /** The booking's payment once Razorpay's webhook has settled it; null if it hasn't within the wait. */
  const waitForConfirmation = async (bookingId: string, token: string): Promise<BookingPaymentSummary | null> => {
    const until = Date.now() + CONFIRM_WAIT_MS;
    while (Date.now() < until) {
      const summary = await getBookingSummary(bookingId, token).catch(() => null);
      if (summary && summary.paymentSummary.paymentStatus !== "UNPAID") return summary.paymentSummary;
      await sleep(CONFIRM_EVERY_MS);
    }
    return null;
  };

  /** Razorpay's checkout for the chosen amount; once paid, waits for the booking to be confirmed and shows the receipt. */
  const pay = async (choice: PaymentChoice) => {
    if (!order || !contact) return;
    setPaying("OPENING");
    setPayError(null);
    try {
      const session = await currentSession();
      if (!session) throw new Error("Please log in again.");
      const token = session.accessToken;
      const razorpayOrder = await createPaymentOrder({ bookingId: order.bookingId, amountType: choice === "DEPOSIT" ? "PARTIAL" : "FULL" }, token);
      const outcome = await openRazorpay({
        key: razorpayOrder.razorpayKeyId,
        order_id: razorpayOrder.razorpayOrderId,
        currency: razorpayOrder.currency,
        name: "Scoutripper",
        description: trip.packageTitle,
        prefill: { name: `${contact.firstName} ${contact.lastName}`.trim(), email: contact.email, contact: contact.phone },
      });
      if (outcome.status === "CLOSED") return setPaying(null);
      if (outcome.status === "FAILED") throw new Error(`${outcome.message} No money was taken; you can try again.`);

      setPaying("CONFIRMING");
      const { razorpay_payment_id, razorpay_order_id, razorpay_signature } = outcome.response;
      await verifyPayment({ paymentId: razorpayOrder.paymentId, razorpayPaymentId: razorpay_payment_id, razorpayOrderId: razorpay_order_id, razorpaySignature: razorpay_signature }, token);
      const confirmed = await waitForConfirmation(order.bookingId, token);
      // Verified means Razorpay took the money. If the webhook is slow, show what was paid; the email follows once it confirms.
      const deposit = choice === "DEPOSIT" ? order.options.deposit : null;
      const balance = confirmed
        ? confirmed.remainingAmount > 0 && confirmed.balanceDueDate
          ? { amount: confirmed.remainingAmount, dueBy: confirmed.balanceDueDate }
          : null
        : deposit && { amount: deposit.remaining, dueBy: deposit.dueBy };
      setReceipt({
        orderNumber: order.bookingId.slice(-6).toUpperCase(),
        paidAt: confirmed?.paidAt ?? new Date().toISOString(),
        paymentMethod: "Razorpay",
        paid: confirmed?.amountPaid ?? razorpayOrder.amount,
        balance,
      });
      setPaying(null);
      show("RECEIPT");
    } catch (error) {
      setPayError(errorText(error));
      setPaying(null);
    }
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
      {/* Every step needs a login: logged out, only the login card shows, without the stepper. */}
      <div className="flex min-w-0 flex-col gap-5">
        <LoginGate>
          {({ user }) => (
            <>
              <CheckoutStepper current={step} />
              {step === "PERSONAL_INFO" && (contact?.email === user.email ? (
                <PersonalInfoStep initial={contact} onNext={(entered) => void book(entered, trekkers)} saving={booking} error={bookError} />
              ) : (
                <AccountPersonalInfo key={user.email} user={user} onNext={(entered) => void book(entered, trekkers)} saving={booking} error={bookError} />
              ))}
              {step === "PAYMENT" &&
                (order ? (
                  <PaymentStep options={order.options} currency={departure.currency} paying={paying} error={payError} onBack={() => show("PERSONAL_INFO")} onPay={(chosen) => void pay(chosen)} />
                ) : (
                  // Booking again for a changed group.
                  <Skeleton className="h-80 w-full rounded-xl" />
                ))}
              {step === "RECEIPT" && receipt && contact && <ReceiptStep receipt={receipt} contact={contact} currency={departure.currency} />}
            </>
          )}
        </LoginGate>
      </div>

      <aside className="flex flex-col gap-4">
        <OrderSummary trip={fullTrip} onChangeTrekkers={locked || booking ? null : () => setEditingTrekkers(true)} />
        {prices && <PriceSummary prices={prices} />}
        {step === "RECEIPT" && <WhatsNext trip={fullTrip} />}
      </aside>
      <EditTrekkersDialog open={editingTrekkers} onOpenChange={setEditingTrekkers} trekkers={trekkers} max={departure.availableSeats} policy={childPolicy} onSave={changeTrekkers} />
    </div>
  );
}
