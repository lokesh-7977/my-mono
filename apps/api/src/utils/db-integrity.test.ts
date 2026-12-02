import { describe, expect, it } from "vitest";
import { auditDatabase, createExtraIndexes } from "./db-integrity.js";

/** Replies per collection; anything not listed comes back clean. */
const fakePrisma = (replies: Record<string, { rows?: unknown[]; n?: number }> = {}) => {
  const commands: any[] = [];
  return {
    commands,
    $runCommandRaw: (async (command: any) => {
      commands.push(command);
      const reply = replies[command.aggregate ?? command.count] ?? {};
      return command.aggregate
        ? { cursor: { firstBatch: reply.rows ?? [] } }
        : { ok: 1, n: reply.n ?? 0 };
    }) as any,
  };
};

describe("auditDatabase", () => {
  it("reports nothing on clean data and never writes", async () => {
    const prisma = fakePrisma();
    expect(await auditDatabase(prisma)).toEqual({ blockers: [], warnings: [] });
    expect(prisma.commands.every((c) => "aggregate" in c || "count" in c)).toBe(true);
  });

  it("blocks on values that would break a unique index, naming the records", async () => {
    const { blockers } = await auditDatabase(
      fakePrisma({
        PackageItineraryDay: { rows: [{ _id: { packageId: "p1", dayNumber: 2 }, ids: ["a", "b"] }] },
        Payment: { rows: [{ _id: { gatewayOrderId: "order_1" }, ids: ["x", "y"] }] },
      }),
    );

    expect(blockers).toHaveLength(2);
    expect(blockers.join("\n")).toContain('{"packageId":"p1","dayNumber":2}: a, b');
    expect(blockers.join("\n")).toContain('{"gatewayOrderId":"order_1"}: x, y');
  });

  it("allows one location without a slug but blocks on two", async () => {
    expect((await auditDatabase(fakePrisma({ Location: { n: 1 } }))).blockers).toEqual([]);
    expect((await auditDatabase(fakePrisma({ Location: { n: 2 } }))).blockers[0]).toContain(
      "backfill:location-slugs",
    );
  });

  it("warns about teams pointing at a missing location", async () => {
    const { blockers, warnings } = await auditDatabase(
      fakePrisma({ Team: { rows: [{ _id: "t1", locationId: "GONE" }] } }),
    );
    expect(blockers).toEqual([]);
    expect(warnings[0]).toContain("t1 -> GONE");
  });
});

describe("createExtraIndexes", () => {
  it("makes gateway order ids unique without clashing on payments that have none", async () => {
    const prisma = fakePrisma();
    await createExtraIndexes(prisma);
    expect(prisma.commands.find((c) => c.createIndexes === "Payment").indexes[0]).toMatchObject({
      key: { gatewayOrderId: 1 },
      unique: true,
      partialFilterExpression: { gatewayOrderId: { $type: "string" } },
    });
  });

  it("expires sessions at their own expiresAt", async () => {
    const prisma = fakePrisma();
    await createExtraIndexes(prisma);
    expect(prisma.commands.find((c) => c.createIndexes === "Session").indexes[0]).toMatchObject({
      key: { expiresAt: 1 },
      expireAfterSeconds: 0,
    });
  });
});
