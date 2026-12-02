import { describe, expect, it, vi } from "vitest";
import { migrateLocationGeo, toGeoPoint } from "./location-geo.js";

describe("toGeoPoint", () => {
  it("stores coordinates as [longitude, latitude]", () => {
    expect(toGeoPoint(31.96, 77.11)).toEqual({ type: "Point", coordinates: [77.11, 31.96] });
  });

  it("keeps zero coordinates", () => {
    expect(toGeoPoint(0, 0)).toEqual({ type: "Point", coordinates: [0, 0] });
  });

  it.each([
    [null, 77.11],
    [31.96, null],
    [undefined, undefined],
  ])("is null when either coordinate is missing (%s, %s)", (latitude, longitude) => {
    expect(toGeoPoint(latitude, longitude)).toBeNull();
  });
});

describe("migrateLocationGeo", () => {
  const fakePrisma = (reply: (command: any) => unknown) => {
    const commands: any[] = [];
    return {
      commands,
      $runCommandRaw: (async (command: any) => {
        commands.push(command);
        return reply(command);
      }) as any,
    };
  };

  it("fills points and clears stale ones before building the 2dsphere index", async () => {
    const prisma = fakePrisma((c) =>
      c.update ? { n: 3, nModified: c.updates[0].q.$nor ? 1 : 2 } : { ok: 1, n: 0 },
    );

    const result = await migrateLocationGeo(prisma);

    expect(result).toEqual({ filled: 2, cleared: 1, invalid: 0 });

    const fill = prisma.commands.find((c) => c.update && !c.updates[0].q.$nor);
    expect(fill.updates[0].u).toEqual([
      { $set: { geoPoint: { type: "Point", coordinates: ["$longitude", "$latitude"] } } },
    ]);

    expect(prisma.commands.at(-1)).toEqual({
      createIndexes: "Location",
      indexes: [{ key: { geoPoint: "2dsphere" }, name: "Location_geoPoint_2dsphere" }],
    });
  });

  it("only reads on a dry run", async () => {
    const prisma = fakePrisma(() => ({ ok: 1, n: 4 }));

    await migrateLocationGeo(prisma, { dryRun: true });

    expect(prisma.commands.length).toBeGreaterThan(0);
    expect(prisma.commands.every((c) => "count" in c)).toBe(true);
  });

  it("stops before the index when MongoDB reports write errors", async () => {
    const prisma = fakePrisma((c) =>
      c.update ? { n: 0, nModified: 0, writeErrors: [{ errmsg: "boom" }] } : { ok: 1, n: 0 },
    );

    await expect(migrateLocationGeo(prisma)).rejects.toThrow("boom");
    expect(prisma.commands.some((c) => "createIndexes" in c)).toBe(false);
  });
});
