import { describe, expect, it, vi } from "vitest";
import { readMigrationTreks, migrationUpdateFilter } from "./how-to-reach-migration.js";

describe("transport migration pagination", () => {
  it("continues after short batches and closes each cursor", async () => {
    const run = vi.fn()
      .mockResolvedValueOnce({ cursor: { firstBatch: [{ _id: "a" }] } })
      .mockResolvedValueOnce({ cursor: { firstBatch: [{ _id: "b" }] } })
      .mockResolvedValueOnce({ cursor: { firstBatch: [] } });
    const result = await readMigrationTreks({ $runCommandRaw: run });
    expect(result.map(trek => trek._id)).toEqual(["a", "b"]);
    expect(run.mock.calls.map(([command]) => command.filter)).toEqual([
      {}, { _id: { $gt: "a" } }, { _id: { $gt: "b" } },
    ]);
    for (const [command] of run.mock.calls) {
      expect(command).toMatchObject({ singleBatch: true, sort: { _id: 1 } });
    }
  });
  it("matches the original value to preserve concurrent edits", () => {
    expect(migrationUpdateFilter({ _id: "a", howToReach: "Old copy" })).toEqual({
      _id: "a", howToReach: { $eq: "Old copy" },
    });
    expect(migrationUpdateFilter({ _id: "a" })).toEqual({
      _id: "a", howToReach: { $exists: false },
    });
    expect(migrationUpdateFilter({ _id: "a", howToReach: null })).toEqual({
      _id: "a", howToReach: { $eq: null },
    });
  });
});
