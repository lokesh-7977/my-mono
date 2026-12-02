import { expect, it, vi } from "vitest";

const aggregateRaw = vi.fn();
vi.mock("../utils/prisma.js", () => ({ prisma: { location: { aggregateRaw } } }));

const { findLocationsWithinRadius } = await import("./location.repository.js");

it("runs $geoNear first, in metres, and leaves out the excluded ids", async () => {
  aggregateRaw.mockResolvedValue([{ id: "MANDI" }]);

  const rows = await findLocationsWithinRadius({
    latitude: 31.96,
    longitude: 77.11,
    radiusKm: 500,
    excludeIds: ["KULLU", "HP"],
    limit: 8,
  });

  expect(rows).toEqual([{ id: "MANDI" }]);

  const { pipeline } = aggregateRaw.mock.calls[0]![0];
  expect(pipeline[0]).toEqual({
    $geoNear: {
      near: { type: "Point", coordinates: [77.11, 31.96] },
      key: "geoPoint",
      distanceField: "distanceMeters",
      maxDistance: 500_000,
      spherical: true,
      query: { _id: { $nin: ["KULLU", "HP"] } },
    },
  });
  expect(pipeline[1]).toEqual({ $limit: 8 });
});
