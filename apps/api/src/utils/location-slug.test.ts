import { describe, expect, it } from "vitest";
import { assignLocationSlugs, isValidSlug, slugify } from "./location-slug.js";

describe("slugify", () => {
  it("lower-cases and hyphenates words", () => {
    expect(slugify("Himachal Pradesh")).toBe("himachal-pradesh");
  });

  it("strips accents and punctuation", () => {
    expect(slugify("  Kullu (M.C.) — Zone 2 ")).toBe("kullu-m-c-zone-2");
    expect(slugify("Bhavnagar Mahānagarpālikā")).toBe("bhavnagar-mahanagarpalika");
  });

  it("falls back to 'location' when nothing usable is left", () => {
    expect(slugify("***")).toBe("location");
  });
});

describe("isValidSlug", () => {
  it("accepts lowercase hyphenated slugs only", () => {
    expect(isValidSlug("west-bengal")).toBe(true);
    expect(isValidSlug("West-Bengal")).toBe(false);
    expect(isValidSlug("west--bengal")).toBe(false);
    expect(isValidSlug("-west")).toBe(false);
  });
});

describe("assignLocationSlugs", () => {
  const rows = [
    { id: "STATE:1", name: "Bihar", parentId: null, type: "STATE" },
    { id: "STATE:2", name: "Maharashtra", parentId: null, type: "STATE" },
    { id: "DIST:1", name: "Aurangabad", parentId: "STATE:1", type: "DISTRICT" },
    { id: "DIST:2", name: "Aurangabad", parentId: "STATE:2", type: "DISTRICT" },
    { id: "DIST:3", name: "Kullu", parentId: "STATE:2", type: "DISTRICT" },
  ];

  it("uses the bare name when it is unique", () => {
    const slugs = assignLocationSlugs(rows);
    expect(slugs.get("STATE:1")).toBe("bihar");
    expect(slugs.get("DIST:3")).toBe("kullu");
  });

  it("adds the parent name when two locations share a name", () => {
    const slugs = assignLocationSlugs(rows);
    expect(slugs.get("DIST:1")).toBe("aurangabad-bihar");
    expect(slugs.get("DIST:2")).toBe("aurangabad-maharashtra");
  });

  it("adds the type, then an id suffix, when parent names also clash", () => {
    const clash = [
      { id: "S:1", name: "Goa", parentId: null, type: "STATE" },
      { id: "D:1", name: "Panaji", parentId: "S:1", type: "DISTRICT" },
      { id: "U:1", name: "Panaji", parentId: "S:1", type: "URBAN_LOCAL_BODY" },
      { id: "U:2", name: "Panaji", parentId: "S:1", type: "URBAN_LOCAL_BODY" },
    ];
    const slugs = assignLocationSlugs(clash);
    expect(slugs.get("D:1")).toBe("panaji-goa-district");
    expect(new Set(slugs.values()).size).toBe(clash.length);
    expect(slugs.get("U:1")).toMatch(/^panaji-goa-urban-local-body-[a-z0-9]+$/);
  });

  it("never reuses a slug that is already taken", () => {
    const slugs = assignLocationSlugs(rows.slice(0, 1), new Set(["bihar"]));
    expect(slugs.get("STATE:1")).not.toBe("bihar");
  });

  it("produces unique slugs for every row", () => {
    const slugs = assignLocationSlugs(rows);
    expect(new Set(slugs.values()).size).toBe(rows.length);
  });
});
