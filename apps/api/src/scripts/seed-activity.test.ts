// frontend-integration-checklist.md §6: seasonal departures and seeded reviews.
import { describe, expect, it } from "vitest";
import { lastSeasonalDeparture, reviewRatings, seasonalDepartures, seasonMonths } from "./seed-activity.js";

const months = (text: string) => [...seasonMonths(text)].sort((a, b) => a - b);

describe("trek seasons", () => {
  it("reads ranges, lists, year wraps and year round", () => {
    expect(months("June to September")).toEqual([5, 6, 7, 8]);
    expect(months("March to June, September to December")).toEqual([2, 3, 4, 5, 8, 9, 10, 11]);
    expect(months("December to April")).toEqual([0, 1, 2, 3, 11]);
    expect(months("Year round; snow from December to March")).toHaveLength(12);
    expect(months("whenever")).toHaveLength(12);
  });

  it("puts departures on in-season Saturdays, two weeks apart", () => {
    const dates = seasonalDepartures("June to September", new Date("2026-12-11T00:00:00Z"), 3);
    expect(dates.map((d) => d.toISOString().slice(0, 10))).toEqual(["2027-06-05", "2027-06-19", "2027-07-03"]);
    for (const d of dates) expect(d.getUTCDay()).toBe(6);
  });

  it("finds the last in-season departure that has already ended", () => {
    const now = new Date("2026-12-11T00:00:00Z");
    const start = lastSeasonalDeparture("June to September", now, 5)!;
    expect(start.toISOString().slice(0, 10)).toBe("2026-09-26");
    const winter = lastSeasonalDeparture("December to April", now, 6)!;
    expect(winter.getTime() + 5 * 86_400_000).toBeLessThan(now.getTime());
    expect(winter.getUTCDay()).toBe(6);
  });
});

describe("seeded ratings", () => {
  it("makes every third package top rated (4.5+ with 5+ reviews possible), others mixed", () => {
    const avg = (r: number[]) => r.reduce((a, b) => a + b, 0) / r.length;
    expect(avg(reviewRatings(0, 6))).toBeGreaterThanOrEqual(4.5);
    expect(avg(reviewRatings(1, 6))).toBeLessThan(4.5);
  });
});
