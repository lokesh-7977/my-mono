/** apps/docs/checklists/done/master-trek/featured-treks-checklist.md */
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../utils/prisma.js", () => ({ prisma: {} }));
vi.mock("../repositories/trek-card.repository.js");

const CardRepo = await import("../repositories/trek-card.repository.js");
const { toTrekCard, getFeaturedTreksService } = await import("./trek-card.service.js");

const DAY = 86_400_000;
const row = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  slug: id,
  name: id.toUpperCase(),
  coverImageUrl: `https://img/${id}.jpg`,
  difficulty: "MODERATE",
  durationDays: 5,
  distanceKm: 26,
  maxAltitude: 4270,
  isFeatured: false,
  featuredRank: null,
  featuredUpdatedAt: null,
  createdAt: new Date("2026-01-01"),
  location: { name: "Kullu" },
  packages: [],
  ...extra,
});

beforeEach(() => vi.resetAllMocks());

describe("toTrekCard", () => {
  it("builds the card the web TrekCard needs", () => {
    const card = toTrekCard(
      row("hampta", {
        packages: [
          {
            schedules: [
              { price: 12000, adultPrice: null, childPrice: null, currency: "INR" },
              { price: null, adultPrice: 9800, childPrice: 7500, currency: "INR" },
            ],
            reviews: [{ rating: 5 }, { rating: 4 }],
          },
          { schedules: [], reviews: [{ rating: 4 }] },
        ],
      }) as never,
    );

    expect(card).toEqual({
      id: "hampta",
      slug: "hampta",
      name: "HAMPTA",
      coverImageUrl: "https://img/hampta.jpg",
      locationName: "Kullu",
      difficulty: "MODERATE",
      durationDays: 5,
      durationHours: null,
      distanceKm: 26,
      maxAltitude: 4270,
      maxAltitudeFt: 14009,
      startingPrice: 7500,
      currency: "INR",
      rating: 4.3,
      reviewCount: 3,
      isFeatured: false,
    });
  });

  it("returns null price and rating when there are no schedules or reviews", () => {
    const card = toTrekCard(row("new") as never);
    expect(card.startingPrice).toBeNull();
    expect(card.rating).toBeNull();
    expect(card.reviewCount).toBe(0);
  });
});

describe("getFeaturedTreksService", () => {
  it("orders featured treks by rank, then most recently featured, then newest", async () => {
    vi.mocked(CardRepo.findFeaturedTrekCardRows).mockResolvedValue([
      row("c", { isFeatured: true, featuredUpdatedAt: new Date(Date.now() - DAY) }),
      row("a", { isFeatured: true, featuredRank: 2 }),
      row("b", { isFeatured: true, featuredRank: 1 }),
      row("d", { isFeatured: true, featuredUpdatedAt: new Date() }),
    ] as never);
    vi.mocked(CardRepo.findNewestTrekCardRows).mockResolvedValue([] as never);

    const cards = await getFeaturedTreksService(4);
    expect(cards.map((c) => c.id)).toEqual(["b", "a", "d", "c"]);
  });

  it("pads with the newest active treks when fewer are featured", async () => {
    vi.mocked(CardRepo.findFeaturedTrekCardRows).mockResolvedValue([row("f", { isFeatured: true })] as never);
    vi.mocked(CardRepo.findNewestTrekCardRows).mockResolvedValue([row("n1"), row("n2")] as never);

    const cards = await getFeaturedTreksService(3);
    expect(cards.map((c) => [c.id, c.isFeatured])).toEqual([["f", true], ["n1", false], ["n2", false]]);
    expect(CardRepo.findNewestTrekCardRows).toHaveBeenCalledWith(["f"], 2);
  });

  it("does not pad when enough treks are featured", async () => {
    vi.mocked(CardRepo.findFeaturedTrekCardRows).mockResolvedValue([row("a", { isFeatured: true }), row("b", { isFeatured: true })] as never);

    const cards = await getFeaturedTreksService(1);
    expect(cards).toHaveLength(1);
    expect(CardRepo.findNewestTrekCardRows).not.toHaveBeenCalled();
  });
});
