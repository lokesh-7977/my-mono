import { CustomError } from "./custom-error.js";
const WINDOW_MS = 60 * 60 * 1000;
const buckets = new Map<string, { count: number; expires: number }>();
/** Per-process limits. Use the socket address, or a trusted ingress-provided address. */
export function checkEnquiryRateLimit(email: string, address?: string, now = Date.now()) {
  for (const [key, entry] of buckets) {
    if (entry.expires <= now) buckets.delete(key);
  }
  const limits: [string, number][] = [[`email:${email.trim().toLowerCase()}`, 5]];
  if (address) limits.push([`ip:${address}`, 20]);
  for (const [key, limit] of limits) {
    if ((buckets.get(key)?.count ?? 0) >= limit) {
      throw new CustomError("Too many enquiries. Please try again in an hour.", 429);
    }
  }
  for (const [key] of limits) {
    const entry = buckets.get(key) ?? { count: 0, expires: now + WINDOW_MS };
    entry.count += 1;
    buckets.set(key, entry);
  }
}
