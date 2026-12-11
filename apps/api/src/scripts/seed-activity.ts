/**
 * Staging activity for seed-staging.ts (frontend-integration-checklist.md §6):
 * departures inside each trek's season, and past trips with bookings,
 * payments and reviews, so Popular Treks, the "Most Popular" / "Top Rated"
 * tags and the guide's rating and quote have data. Placeholders, not real
 * customers: travellers are `seed-traveller-*` users on scoutripper.test.
 */
import { uuidv7 } from "uuidv7";
import type { PrismaClient } from "@mono/database";

const DAY = 24 * 60 * 60 * 1000;
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * DAY);

const MONTHS = [
  "january", "february", "march", "april", "may", "june",
  "july", "august", "september", "october", "november", "december",
];

const monthIndex = (word: string) => MONTHS.findIndex((m) => word.startsWith(m.slice(0, 3)));

/**
 * Months (0–11) a trek runs in, from its `bestSeason` text: "March to June,
 * September to December", "December to April" (wraps the year), "Year round;
 * snow from December to March" (every month). Unreadable text → every month.
 */
export function seasonMonths(bestSeason: string): Set<number> {
  const all = new Set(MONTHS.map((_, i) => i));
  const text = bestSeason.toLowerCase().split(";")[0]!.trim();
  if (!text || text.startsWith("year round") || text.startsWith("all year")) return all;

  const months = new Set<number>();
  for (const part of text.split(/,|\band\b/)) {
    const words = part.trim().split(/\s+to\s+|\s*[–-]\s*/).map((w) => w.trim()).filter(Boolean);
    const from = monthIndex(words[0] ?? "");
    const to = monthIndex(words[words.length - 1] ?? "");
    if (from < 0 || to < 0) continue;
    for (let m = from; ; m = (m + 1) % 12) {
      months.add(m);
      if (m === to) break;
    }
  }
  return months.size ? months : all;
}

const nextSaturday = (d: Date) => {
  const day = new Date(d);
  day.setUTCHours(6, 0, 0, 0);
  while (day.getUTCDay() !== 6) day.setUTCDate(day.getUTCDate() + 1);
  return day;
};

/**
 * The first `count` Saturdays on or after `from` whose month is in season,
 * at least `gapDays` apart (looks up to two years ahead).
 */
export function seasonalDepartures(bestSeason: string, from: Date, count: number, gapDays = 14): Date[] {
  const season = seasonMonths(bestSeason);
  const dates: Date[] = [];
  for (let d = nextSaturday(from); dates.length < count && d < addDays(from, 730); d = addDays(d, 7)) {
    const last = dates[dates.length - 1];
    if (season.has(d.getUTCMonth()) && (!last || d.getTime() - last.getTime() >= gapDays * DAY)) dates.push(d);
  }
  return dates;
}

/** The latest in-season Saturday whose trek (of `durationDays`) ended before `before`. */
export function lastSeasonalDeparture(bestSeason: string, before: Date, durationDays: number): Date | null {
  const season = seasonMonths(bestSeason);
  let d = nextSaturday(addDays(before, -(durationDays + 7)));
  while (d.getTime() + (durationDays - 1) * DAY >= before.getTime()) d = addDays(d, -7);
  for (let i = 0; i < 60; i++, d = addDays(d, -7)) {
    if (season.has(d.getUTCMonth())) return d;
  }
  return null;
}

// ---------------------------------------------------------------- travellers

const TRAVELLERS = [
  ["Ananya", "Sharma"], ["Rohan", "Verma"], ["Meera", "Iyer"], ["Arjun", "Patel"],
  ["Sneha", "Kulkarni"], ["Vikram", "Reddy"], ["Isha", "Bose"], ["Kabir", "Malhotra"],
] as const;

export async function upsertTravellers(prisma: PrismaClient): Promise<{ id: string; firstName: string; lastName: string; email: string }[]> {
  const users = [];
  for (const [i, [firstName, lastName]] of TRAVELLERS.entries()) {
    const id = `seed-traveller-${i + 1}`;
    const email = `seed.traveller${i + 1}@scoutripper.test`;
    await prisma.user.upsert({
      where: { id },
      update: { name: `${firstName} ${lastName}`, firstName, lastName },
      create: { id, googleId: `seed-google-traveller-${i + 1}`, email, name: `${firstName} ${lastName}`, firstName, lastName, role: "USER" },
    });
    users.push({ id, firstName, lastName, email });
  }
  return users;
}

// ---------------------------------------------------------------- reviews

const REVIEW_TEXT: Record<number, [string, string][]> = {
  5: [
    ["Best trek of my life", "Everything was planned to the minute. The guide knew every turn of the trail and kept the group together."],
    ["Worth every rupee", "Great food at the camps, clean tents and a leader who really cared about safety."],
    ["Would book again", "Small group, unhurried pace and stunning campsites. The summit morning was unforgettable."],
  ],
  4: [
    ["Very well organised", "Good guide and tasty food. The last day's descent was long, but the team helped everyone down."],
    ["Lovely trek, small hiccups", "Pickup ran an hour late, otherwise a smooth and beautiful trek."],
  ],
  3: [
    ["Good trail, average camps", "The views made up for it, but the tents were cramped and the group was bigger than promised."],
  ],
};

/** Ratings for one package's reviews: a third of packages are excellent (4.5+ average), the rest mixed. */
export function reviewRatings(packageIndex: number, count: number): number[] {
  const excellent = [5, 5, 4, 5, 5, 5, 4];
  const mixed = [4, 5, 3, 4, 4, 5, 3];
  const pattern = packageIndex % 3 === 0 ? excellent : mixed;
  return Array.from({ length: count }, (_, i) => pattern[i % pattern.length]!);
}

// ---------------------------------------------------------------- per package

/** Reviews (completed past bookings) and recent confirmed bookings per package, varied so some qualify as popular / top rated. */
const REVIEWS_PER_PACKAGE = [6, 3, 5, 2, 7, 4];
const RECENT_BOOKINGS_PER_PACKAGE = [5, 1, 3, 0, 4, 2];

export type SeedPackage = {
  index: number;
  packageId: string;
  bestSeason: string;
  durationDays: number;
  pricePaise: number;
  maxParticipants: number;
  schedule: (startDate: Date, availableSeats: number, status: "OPEN" | "COMPLETED") => Record<string, unknown>;
  /** The last upcoming departure, which takes the recent bookings. */
  upcoming: { id: string; availableSeats: number };
};

type Traveller = Awaited<ReturnType<typeof upsertTravellers>>[number];

const bookingData = (traveller: Traveller, scheduleId: string, pricePaise: number, adults: number, status: "CONFIRMED" | "COMPLETED", bookedAt: Date) => ({
  id: uuidv7(),
  userId: traveller.id,
  scheduleId,
  adultCount: adults,
  childCount: 0,
  firstName: traveller.firstName,
  lastName: traveller.lastName,
  email: traveller.email,
  subtotalPaise: pricePaise * adults,
  totalAmountPaise: pricePaise * adults,
  currency: "INR",
  status,
  bookedAt,
  createdAt: bookedAt,
});

const paymentData = (bookingId: string, amountPaise: number, paidAt: Date) => ({
  id: uuidv7(),
  bookingId,
  amountPaise,
  currency: "INR",
  paymentType: "FULL" as const,
  paymentGateway: "seed",
  status: "SUCCESS" as const,
  paidAt,
  createdAt: paidAt,
});

/**
 * One completed past departure with reviewed bookings, plus confirmed
 * bookings made in the last 60 days on the package's last upcoming departure.
 */
export async function seedPackageActivity(prisma: PrismaClient, pkg: SeedPackage, travellers: Traveller[], now: Date) {
  let bookings = 0;
  let reviews = 0;

  const reviewCount = REVIEWS_PER_PACKAGE[pkg.index % REVIEWS_PER_PACKAGE.length]!;
  const pastStart = lastSeasonalDeparture(pkg.bestSeason, now, pkg.durationDays);
  if (pastStart && reviewCount > 0) {
    const scheduleId = uuidv7();
    await prisma.packageSchedule.create({ data: { ...pkg.schedule(pastStart, Math.max(0, pkg.maxParticipants - reviewCount), "COMPLETED"), id: scheduleId } as never });
    const tripEnd = addDays(pastStart, pkg.durationDays - 1);
    for (const [i, rating] of reviewRatings(pkg.index, reviewCount).entries()) {
      const traveller = travellers[(pkg.index + i) % travellers.length]!;
      const bookedAt = addDays(pastStart, -(20 + i * 3));
      const booking = bookingData(traveller, scheduleId, pkg.pricePaise, 1, "COMPLETED", bookedAt);
      await prisma.packageBooking.create({ data: booking });
      await prisma.payment.create({ data: paymentData(booking.id, booking.totalAmountPaise, bookedAt) });
      const texts = REVIEW_TEXT[rating]!;
      const [title, comment] = texts[(pkg.index + i) % texts.length]!;
      const reviewedAt = addDays(tripEnd, 2 + i);
      await prisma.review.create({
        data: {
          id: uuidv7(),
          userId: traveller.id,
          packageId: pkg.packageId,
          bookingId: booking.id,
          rating,
          guideExpertise: rating,
          safetyProtocols: Math.min(5, rating + (i % 2)),
          logisticsAndCare: Math.max(1, rating - (i % 3 === 2 ? 1 : 0)),
          sustainableImpact: rating,
          title,
          comment,
          imageUrls: [],
          createdAt: reviewedAt,
        },
      });
      bookings++;
      reviews++;
    }
  }

  // Recent confirmed bookings (2 travellers each) on the last upcoming departure.
  const recent = Math.min(
    RECENT_BOOKINGS_PER_PACKAGE[pkg.index % RECENT_BOOKINGS_PER_PACKAGE.length]!,
    Math.floor(pkg.upcoming.availableSeats / 2),
  );
  for (let i = 0; i < recent; i++) {
    const traveller = travellers[(pkg.index * 3 + i) % travellers.length]!;
    const bookedAt = addDays(now, -(5 + i * 9));
    const booking = bookingData(traveller, pkg.upcoming.id, pkg.pricePaise, 2, "CONFIRMED", bookedAt);
    await prisma.packageBooking.create({ data: booking });
    await prisma.payment.create({ data: paymentData(booking.id, booking.totalAmountPaise, bookedAt) });
    bookings++;
  }
  if (recent > 0) {
    await prisma.packageSchedule.update({
      where: { id: pkg.upcoming.id },
      data: { availableSeats: pkg.upcoming.availableSeats - recent * 2 },
    });
  }

  return { bookings, reviews };
}
