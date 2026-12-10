/**
 * Response shapes from apps/docs/Scoutripper_Api_Report.md success examples.
 */
import { describe, expect, it, vi } from "vitest";
import { Hono } from "hono";

const locationFindMany = vi.fn(async () => []);
vi.mock("../utils/prisma.js", () => ({
  prisma: { location: { findMany: locationFindMany } },
}));
vi.mock("../services/payment.service.js", () => ({
  createBalanceOrderService: vi.fn(),
  createPaymentOrderService: vi.fn(),
  handleRazorpayWebhookService: vi.fn(async () => undefined),
  verifyPaymentService: vi.fn(),
}));
vi.mock("../repositories/package.repository.js");
vi.mock("../repositories/master-trek.repository.js");

const { searchLocations } = await import("../repositories/location.repository.js");
const { razorpayWebhookController } = await import("./payment.controller.js");
const PackageRepo = await import("../repositories/package.repository.js");
const { getUpcomingDeparturesService } = await import("../services/package.service.js");

describe("#6 location children", () => {
  it("selects createdAt and updatedAt", async () => {
    await searchLocations({ parentId: "DIST:12", limit: 20 });

    expect(locationFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { parentId: "DIST:12" },
        orderBy: [{ name: "asc" }, { id: "asc" }],
        take: 21,
        select: expect.objectContaining({ createdAt: true, updatedAt: true }),
      }),
    );
  });
});

describe("#73 payment webhook", () => {
  it("returns data { received: true }", async () => {
    const app = new Hono();
    app.post("/webhook", razorpayWebhookController);

    const res = await app.request("/webhook", { method: "POST", body: "{}" });

    expect(await res.json()).toMatchObject({ success: true, data: { received: true } });
  });
});

describe("#63 upcoming departures", () => {
  it("includes packageTitle", async () => {
    vi.mocked(PackageRepo.findUpcomingDepartures).mockResolvedValue([
      {
        id: "s1",
        startDate: new Date(),
        endDate: new Date(),
        price: 9500,
        adultPrice: null,
        availableSeats: 13,
        maxParticipants: 20,
        package: {
          id: "p1",
          title: "Hampta Pass",
          galleryImages: [],
          location: null,
          difficulty: "EASY",
          durationDays: 5,
          distanceKm: null,
          reviews: [{ rating: 5 }, { rating: 4 }],
          masterTrek: { distanceKm: 28, maxAltitude: 4200, slug: "hampta", id: "m1", name: "Hampta", coverImageUrl: null, difficulty: "EASY", durationDays: 5 },
          createdBy: { vendorProfile: { id: "h1", verificationStatus: "APPROVED" }, id: "v1", name: "V", avatarUrl: null },
        },
      },
    ] as never);

    const { items: [first] } = await getUpcomingDeparturesService({ limit: 20 });

    expect(first).toMatchObject({ scheduleId: "s1", packageId: "p1", packageTitle: "Hampta Pass",
      masterTrek: { id: "m1", slug: "hampta", name: "Hampta" },
      distanceKm: 28, maxAltitude: 4200, rating: 4.5, trekLeader: { hostId: "h1" },
    });
  });
});
