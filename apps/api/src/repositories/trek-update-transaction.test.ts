import { beforeEach, expect, it, vi } from "vitest";

const calls: string[] = [];
const tx = {
  trekRoute: {
    deleteMany: vi.fn(async (_args: unknown) => {
      calls.push("delete routes");
    }),
  },
  masterTrek: {
    update: vi.fn(async (_args: unknown) => {
      calls.push("update trek");
      return { id: "t1" };
    }),
  },
};

// Only $transaction exists on the outer client: a write outside it would throw.
vi.mock("../utils/prisma.js", () => ({
  prisma: { $transaction: async (run: (client: typeof tx) => unknown) => run(tx) },
}));

const { updateMasterTrekRepo } = await import("./master-trek.repository.js");

beforeEach(() => {
  calls.length = 0;
});

it("replaces routes and updates the trek in one transaction", async () => {
  await updateMasterTrekRepo("t1", { routes: { create: [] } }, { replaceRoutes: true });
  expect(calls).toEqual(["delete routes", "update trek"]);
  expect(tx.trekRoute.deleteMany).toHaveBeenCalledWith({ where: { masterTrekId: "t1" } });
});

it("leaves routes alone when the request has none", async () => {
  await updateMasterTrekRepo("t1", { name: "New" }, { replaceRoutes: false });
  expect(calls).toEqual(["update trek"]);
});

it("passes a failed update on, so the transaction rolls the delete back", async () => {
  tx.masterTrek.update.mockRejectedValueOnce(new Error("boom"));
  await expect(updateMasterTrekRepo("t1", {}, { replaceRoutes: true })).rejects.toThrow("boom");
});
