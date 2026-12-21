import { describe, expect, it } from "vitest";
import { durationDaysFor, itineraryDuration, itineraryProblems } from "./itinerary-type.js";
import { TrekRouteInputSchema } from "../validators/master-trek.validator.js";

describe("itinerary type rules", () => {
  it("a single-day itinerary counts as one day", () => {
    expect(durationDaysFor("SINGLE_DAY", 4)).toBe(1);
    expect(durationDaysFor("MULTI_DAY", 4)).toBe(4);
    expect(durationDaysFor("MULTI_DAY", 0)).toBeNull();
  });

  it("a multi-day itinerary clears the hours of a single-day trek; timed stops and an empty itinerary keep them", () => {
    expect(itineraryDuration("MULTI_DAY", 2)).toEqual({ durationDays: 2, durationHours: null });
    expect(itineraryDuration("SINGLE_DAY", 4)).toEqual({ durationDays: 1 });
    expect(itineraryDuration("MULTI_DAY", 0)).toEqual({ durationDays: null });
  });

  it("stops need ordered times", () => {
    expect(itineraryProblems("SINGLE_DAY", [{ dayNumber: 2, time: "09:30" }, { dayNumber: 1, time: "06:00" }])).toEqual([]);
    expect(itineraryProblems("SINGLE_DAY", [{ dayNumber: 1, time: "09:30" }, { dayNumber: 2, time: "06:00" }])).toHaveLength(1);
  });

  it("staff can create a single-day route with timed stops", () => {
    const route = {
      name: "Day hike",
      itineraryType: "SINGLE_DAY",
      itineraryDays: [
        { dayNumber: 1, time: "06:00", title: "Base" },
        { dayNumber: 2, time: "09:30", title: "Summit" },
      ],
    };
    expect(TrekRouteInputSchema.safeParse(route).success).toBe(true);
    expect(TrekRouteInputSchema.safeParse({ ...route, itineraryDays: [{ dayNumber: 1, title: "Base" }] }).success).toBe(false);
    expect(TrekRouteInputSchema.parse({ name: "Old", itineraryDays: [{ dayNumber: 1, title: "D1" }] }).itineraryType).toBe("MULTI_DAY");
  });
});
