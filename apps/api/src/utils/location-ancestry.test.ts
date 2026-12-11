import { describe, expect, it } from "vitest";
import { ancestryChanged, childAncestry, computeAncestry } from "./location-ancestry.js";

describe("computeAncestry", () => {
  it("lists ancestors top-down and sets depth", () => {
    const result = computeAncestry([
      { id: "ULB:manali", parentId: "DIST:kullu" },
      { id: "COUNTRY:IN", parentId: null },
      { id: "STATE:HP", parentId: "COUNTRY:IN" },
      { id: "DIST:kullu", parentId: "STATE:HP" },
    ]);

    expect(result.get("COUNTRY:IN")).toEqual({ ancestorIds: [], depth: 0 });
    expect(result.get("ULB:manali")).toEqual({
      ancestorIds: ["COUNTRY:IN", "STATE:HP", "DIST:kullu"],
      depth: 3,
    });
  });

  it("stops at a parent that is not in the set, and at cycles", () => {
    const result = computeAncestry([
      { id: "A", parentId: "GONE" },
      { id: "X", parentId: "Y" },
      { id: "Y", parentId: "X" },
    ]);

    expect(result.get("A")).toEqual({ ancestorIds: [], depth: 0 });
    expect(result.get("X")).toEqual({ ancestorIds: ["Y"], depth: 1 });
  });
});

describe("childAncestry", () => {
  it("appends the parent to the parent's own ancestors", () => {
    expect(childAncestry({ id: "STATE:HP", ancestorIds: ["COUNTRY:IN"] })).toEqual({
      ancestorIds: ["COUNTRY:IN", "STATE:HP"],
      depth: 2,
    });
    expect(childAncestry(null)).toEqual({ ancestorIds: [], depth: 0 });
  });
});

describe("ancestryChanged", () => {
  it("treats a row that was never backfilled as changed", () => {
    expect(ancestryChanged({ ancestorIds: [], depth: null }, { ancestorIds: [], depth: 0 })).toBe(true);
    expect(ancestryChanged({ ancestorIds: ["A"], depth: 1 }, { ancestorIds: ["A"], depth: 1 })).toBe(false);
    expect(ancestryChanged({ ancestorIds: ["A"], depth: 1 }, { ancestorIds: ["B"], depth: 1 })).toBe(true);
  });
});
