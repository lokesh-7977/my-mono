import { formatPrice } from "@/lib/format-price";
import type { CheckoutPrices } from "./checkout-types";

/** Each kind of trekker, the discount and fee, and the total. */
export function PriceSummary({ prices }: { prices: CheckoutPrices }) {
  const { currency, lines, discount, bookingFee, total } = prices;
  const rows = [
    ...lines.map((line) => ({ key: line.who, label: `${formatPrice(line.each, currency)} x ${line.count} ${line.who}`, value: line.each > 0 ? formatPrice(line.each * line.count, currency) : "Free", tone: "" })),
    ...(discount > 0 ? [{ key: "discount", label: "Discount", value: `-${formatPrice(discount, currency)}`, tone: "text-primary" }] : []),
    { key: "fee", label: "Booking Fee", value: formatPrice(bookingFee, currency), tone: "" },
  ];

  return (
    <section aria-labelledby="price-summary" className="rounded-xl border border-zinc-200 bg-white p-4">
      <h3 id="price-summary" className="mb-1 border-b border-zinc-200 pb-2.5 text-sm font-bold text-foreground">Your price summary</h3>
      <dl className="text-sm">
        {rows.map(({ key, label, value, tone }) => (
          <div key={key} className="flex items-center justify-between gap-4 border-b border-zinc-100 py-2.5 last:border-b-0">
            <dt className="text-foreground/70">{label}</dt>
            <dd className={tone || "font-semibold text-foreground"}>{value}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-2 flex items-center justify-between rounded-lg bg-zinc-100 px-3 py-3 text-sm font-bold text-foreground">
        <span>Total Price</span>
        <span>{formatPrice(total, currency)}</span>
      </div>
    </section>
  );
}
