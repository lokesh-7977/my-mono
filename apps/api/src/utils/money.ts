/**
 * Money is stored and added up in whole paise (the ...Paise fields). Requests
 * and responses use rupees; utils/prisma.ts converts on read, and repositories
 * convert on write. Never do arithmetic on rupee amounts.
 */

export function toPaise(rupees: number): number;
export function toPaise(rupees: number | null): number | null;
export function toPaise(rupees: number | null): number | null {
  return rupees === null ? null : Math.round(rupees * 100);
}

export function toRupees(paise: number): number;
export function toRupees(paise: number | null): number | null;
export function toRupees(paise: number | null): number | null {
  return paise === null ? null : paise / 100;
}

/** True for amounts with at most two decimals, e.g. 19.99 but not 19.999. */
export const isWholePaise = (rupees: number): boolean =>
  toRupees(toPaise(rupees)) === rupees;

/** depositValue is a percentage or, for a FIXED deposit, rupees. */
export const depositPaise = (
  totalPaise: number,
  deposit: { depositType: "PERCENTAGE" | "FIXED"; depositValue: number },
): number =>
  deposit.depositType === "PERCENTAGE"
    ? Math.round((totalPaise * deposit.depositValue) / 100)
    : toPaise(deposit.depositValue);
