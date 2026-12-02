import { expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ run: vi.fn(), disconnect: vi.fn() }));
vi.mock("@mono/database", () => ({
  PrismaClient: class {
    $runCommandRaw = state.run;
    $disconnect = state.disconnect;
  },
}));
vi.mock("node:fs", () => ({
  readdirSync: () => ["seed.json"],
  readFileSync: () => JSON.stringify({
    slug: "seeded-trek",
    how_to_reach: [{ term: "Road", desc: "Old fixture content" }],
  }),
}));

it("preserves an edited seeded trek and migrates only the legacy document", async () => {
  state.run
    .mockResolvedValueOnce({ cursor: { firstBatch: [
      { _id: "a", slug: "seeded-trek", howToReach: [{ mode: "Train", description: "Admin edited content" }] },
      { _id: "b", name: "Legacy trek", howToReach: "Take a bus" },
    ] } })
    .mockResolvedValueOnce({ cursor: { firstBatch: [] } })
    .mockResolvedValue({ ok: 1, n: 1 });
  await import("./migrate-how-to-reach.js");
  await vi.waitFor(() => expect(state.disconnect).toHaveBeenCalled());
  const updates = state.run.mock.calls.filter(([command]) => command.update);
  expect(updates).toHaveLength(1);
  expect(updates[0]![0].updates[0].q).toEqual({
    _id: "b", howToReach: { $eq: "Take a bus" },
  });
});
