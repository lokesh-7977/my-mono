import { describe, expect, it } from "vitest";
import { scheduleDisplayPrice, startingFare } from "./starting-price.js";
import { normalizeSchedule } from "./schedule-input.js";

const fare = (price: number | null, adultPrice: number | null, childPrice: number | null) => ({ price, adultPrice, childPrice, currency: "INR" });

describe("scheduleDisplayPrice", () => {
  it.each([
    ["single price", fare(9000, null, null), 9000],
    ["adult price when children pay less", fare(null, 999, 799), 999],
    ["single price when both are set", fare(800, 999, 799), 800],
    ["no advertised price for a child-only fare", fare(null, null, 799), null],
    ["adult price when children go free", fare(null, 9000, 0), 9000],
    ["adult price alone", fare(null, 9000, null), 9000],
    ["nothing set", fare(null, null, null), null],
  ])("uses the %s", (_name, schedule, expected) => {
    expect(scheduleDisplayPrice(schedule)).toBe(expected);
  });
});

it("startingFare takes the cheapest departure and its currency", () => {
  expect(startingFare([fare(9000, null, null), { ...fare(null, 4000, 0), currency: "USD" }])).toEqual({ startingPrice: 4000, currency: "USD" });
  expect(startingFare([])).toEqual({ startingPrice: null, currency: null });
});

describe("normalizeSchedule on a package now marked adults only", () => {
  const start = new Date(Date.now() + 30 * 86_400_000);
  const old = {
    status: "OPEN", startDate: start, endDate: new Date(start.getTime() + 86_400_000),
    price: null, adultPrice: 9000, childPrice: 5000, minParticipants: 1, maxParticipants: 20, availableSeats: 0, currency: "INR",
  };

  it("still edits a departure that has an old child price", () => {
    expect(normalizeSchedule({ maxParticipants: 22 }, old, { participants: "ADULTS_ONLY" })).toMatchObject({ maxParticipants: 22, childPricePaise: 500000 });
  });

  it("refuses a newly sent child price", () => {
    expect(() => normalizeSchedule({ childPrice: 4000 }, old, { participants: "ADULTS_ONLY" })).toThrow("Adults-only");
  });

  it("refuses a capacity below the booked seats and allows exactly that many", () => {
    const booked12 = { ...old, availableSeats: 8 };
    expect(() => normalizeSchedule({ maxParticipants: 11 }, booked12)).toThrow("Capacity cannot be lower");
    expect(normalizeSchedule({ maxParticipants: 12 }, booked12).maxParticipants).toBe(12);
  });
});
