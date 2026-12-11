import { describe, expect, it } from "vitest";
import { normalizeHours } from "../utils/hours-backfill.js";

describe("ascent/descent hours backfill", () => {
  it("rewrites one number with a unit, leaves ranges", () => {
    expect(normalizeHours("4 hours")).toBe("4");
    expect(normalizeHours("4.5 hrs")).toBe("4.5");
    expect(normalizeHours("6")).toBe("6");
    expect(normalizeHours("5 - 6 hours")).toBeNull();
    expect(normalizeHours("half a day")).toBeNull();
  });
});
