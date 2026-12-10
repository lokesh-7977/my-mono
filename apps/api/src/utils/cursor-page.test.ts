import { describe, expect, it } from "vitest";
import { cursorPage } from "./cursor-page.js";
import { SearchLocationQuerySchema } from "../validators/location.validator.js";
import { UpcomingDeparturesQuerySchema } from "../validators/package.validator.js";

describe("backend search cursors", () => {
  it("continues after the last returned location even when names are identical", () => {
    const rows = ["a", "b", "c"].map((id) => ({ key: "Kullu", id }));
    const first = cursorPage(rows, 2, (row) => row);
    const query = SearchLocationQuerySchema.parse({ cursor: first.nextCursor, type: "STATE,DISTRICT" });
    expect(query.cursor).toEqual(rows[1]);
    expect(query.type).toEqual(["STATE", "DISTRICT"]);
    expect(first.hasNextPage).toBe(true);
    expect(cursorPage(rows.slice(2), 2, (row) => row).nextCursor).toBeNull();
    expect(UpcomingDeparturesQuerySchema.safeParse({ cursor: first.nextCursor }).success).toBe(false);
  });

  it.each([SearchLocationQuerySchema, UpcomingDeparturesQuerySchema])("defaults to 20 and rejects invalid inputs", (schema) => {
    expect(schema.parse({}).limit).toBe(20);
    for (const query of [{ limit: "21" }, { limit: "1.5" }, { limit: "0" }, { cursor: "invalid" }]) {
      expect(schema.safeParse(query).success).toBe(false);
    }
  });
});
