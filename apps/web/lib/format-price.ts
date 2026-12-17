const LAKH = 100_000;

/**
 * For tight spots such as a calendar day: exact below one lakh, then "₹1.21L" or "₹1.5Cr". Rounded, so
 * show the exact price (formatPrice) wherever it is paid or confirmed.
 */
export function formatShortPrice(amount: number, currency = "INR"): string {
  if (currency !== "INR" || amount < LAKH) return formatPrice(amount, currency);
  return new Intl.NumberFormat("en-IN", { style: "currency", currency, notation: "compact", minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(amount);
}

export function formatPrice(amount: number, currency = "INR"): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}
