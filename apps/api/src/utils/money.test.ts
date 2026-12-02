import { describe, expect, it } from "vitest";
import { depositPaise, isWholePaise, toPaise, toRupees } from "./money.js";
import { migrateMoney } from "./money-migration.js";

describe("paise conversion", () => {
  it.each([
    [19.99, 1999],
    [1.1, 110],
    [16500, 1650000],
    [0.29, 29],
    [8.2, 820],
  ])("%s rupees is %s paise and back", (rupees, paise) => {
    expect(toPaise(rupees)).toBe(paise);
    expect(toRupees(paise)).toBe(rupees);
  });

  it("keeps null", () => {
    expect(toPaise(null)).toBeNull();
    expect(toRupees(null)).toBeNull();
  });

  it("accepts at most two decimals as an amount", () => {
    expect([19.99, 8.2, 1000, 1234567.89].every(isWholePaise)).toBe(true);
    expect([19.999, 0.001].some(isWholePaise)).toBe(false);
  });
});

describe("depositPaise", () => {
  it("takes a percentage of the total, rounded to a paisa", () => {
    expect(depositPaise(99999, { depositType: "PERCENTAGE", depositValue: 25 })).toBe(25000);
  });

  it("reads a fixed deposit as rupees", () => {
    expect(depositPaise(99999, { depositType: "FIXED", depositValue: 250.5 })).toBe(25050);
  });
});

describe("migrateMoney", () => {
  const fakePrisma = () => {
    const commands: any[] = [];
    return {
      commands,
      $runCommandRaw: (async (command: any) => {
        commands.push(command);
        return command.update ? { nModified: 2 } : { n: 2 };
      }) as any,
    };
  };

  it("fills each paise field only where it is missing, and keeps the old field", async () => {
    const prisma = fakePrisma();
    const result = await migrateMoney(prisma);

    expect(result["Payment.amount"]).toBe(2);
    expect(Object.keys(result)).toHaveLength(9);

    const payment = prisma.commands.find(
      (c) => c.update === "Payment" && "amount" in c.updates[0].q,
    );
    expect(payment.updates[0]).toEqual({
      q: { amount: { $type: "number" }, amountPaise: { $exists: false } },
      u: [
        { $set: { amountPaise: { $toLong: { $round: [{ $multiply: ["$amount", 100] }, 0] } } } },
      ],
      multi: true,
    });
    expect(JSON.stringify(prisma.commands)).not.toContain("$unset");
  });

  it("only counts on a dry run", async () => {
    const prisma = fakePrisma();
    await migrateMoney(prisma, { dryRun: true });
    expect(prisma.commands.length).toBe(9);
    expect(prisma.commands.every((c) => "count" in c)).toBe(true);
  });
});
