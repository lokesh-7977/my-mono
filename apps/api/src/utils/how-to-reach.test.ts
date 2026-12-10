/** apps/docs/checklists/done/master-trek/how-to-reach-data-structure-checklist.md */
import { describe, expect, it } from "vitest";
import { fromLegacyString, fromRawTrekData } from "./how-to-reach.js";
import { CreateMasterTrekSchema } from "../validators/master-trek.validator.js";

describe("fromRawTrekData", () => {
  it("maps the raw {term, desc} list to {mode, description}, keeping order", () => {
    const raw = JSON.stringify([
      { term: "By Train", desc: "Joginder Nagar is the nearest station." },
      { term: "By Road", desc: "Manali is well connected by road." },
    ]);

    expect(fromRawTrekData(raw)).toEqual([
      { mode: "By Train", description: "Joginder Nagar is the nearest station." },
      { mode: "By Road", description: "Manali is well connected by road." },
    ]);
  });

  it("accepts an already-parsed array and skips empty entries", () => {
    expect(
      fromRawTrekData([
        { term: " By Air ", desc: " Fly to Bagdogra. " },
        { term: "", desc: "" },
      ]),
    ).toEqual([{ mode: "By Air", description: "Fly to Bagdogra." }]);
  });

  it("returns [] for missing or unreadable data", () => {
    expect(fromRawTrekData(undefined)).toEqual([]);
    expect(fromRawTrekData("not json")).toEqual([]);
  });
});

describe("fromLegacyString", () => {
  it("wraps an old free-text value as one option", () => {
    expect(fromLegacyString("Reach Dehradun and drive to Sankri.")).toEqual([
      { mode: "How to reach", description: "Reach Dehradun and drive to Sankri." },
    ]);
  });

  it("returns [] for empty text", () => {
    expect(fromLegacyString("   ")).toEqual([]);
    expect(fromLegacyString(null)).toEqual([]);
  });
});

describe("howToReach validation", () => {
  const h = CreateMasterTrekSchema.shape.howToReach;

  it("is a non-empty list of {mode, description}", () => {
    expect(h.safeParse([{ mode: "By Train", description: "Nearest station is Dehradun." }]).success).toBe(true);
    expect(h.safeParse([]).success).toBe(false);
    expect(h.safeParse("Reach Dehradun").success).toBe(false);
    expect(h.safeParse([{ mode: "", description: "x" }]).success).toBe(false);
  });
});
