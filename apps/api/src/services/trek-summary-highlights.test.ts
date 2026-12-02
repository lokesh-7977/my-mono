/**
 * apps/docs/checklists/master-trek/trek-summary-checklist.md
 * apps/docs/checklists/master-trek/trek-highlights-checklist.md
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../utils/prisma.js", () => ({ prisma: {} }));
vi.mock("../repositories/master-trek.repository.js");
vi.mock("../repositories/location.repository.js");

const TrekRepo = await import("../repositories/master-trek.repository.js");
const { createMasterTrek } = await import("./master-trek.service.js");
const { CreateMasterTrekSchema, UpdateMasterTrekSchema } = await import("../validators/master-trek.validator.js");

const baseInput = {
  name: "Hampta Pass",
  shortDescription: "Crossover trek",
  description: "From Kullu to Spiti.",
  difficulty: "MODERATE",
  durationDays: 5,
  maxAltitude: 4270,
  distanceKm: 26,
  distinctRoutes: 1,
  locationId: "KULLU",
  latitude: 32.2,
  longitude: 77.2,
  bestSeason: "June to September",
  beginnerFriendly: false,
  overview: "Overview",
  howToReach: [{ mode: "By Road", description: "Drive from Manali." }],
  fitnessInfo: "Fit",
  safetyInfo: "Safe",
  permitInfo: "Permit",
  sustainabilityInfo: "Leave no trace",
  coverImageUrl: "https://img/cover.jpg",
  galleryImages: [],
  status: "DRAFT",
  activities: [],
  routes: [],
  faqs: [],
  nearbyPlaces: [],
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(TrekRepo.findLocationById).mockResolvedValue({ id: "KULLU" } as never);
  vi.mocked(TrekRepo.createMasterTrekRepo).mockImplementation(async (data: any) => data);
});

describe("summary validation", () => {
  it("is optional and capped at 300 characters", () => {
    expect(CreateMasterTrekSchema.shape.summary.safeParse(undefined).success).toBe(true);
    expect(CreateMasterTrekSchema.shape.summary.safeParse("x".repeat(300)).success).toBe(true);
    expect(CreateMasterTrekSchema.shape.summary.safeParse("x".repeat(301)).success).toBe(false);
  });
});

describe("highlights validation", () => {
  it("allows up to 6 lines of up to 160 characters", () => {
    const h = CreateMasterTrekSchema.shape.highlights;
    expect(h.safeParse(undefined).success).toBe(true);
    expect(h.safeParse(Array(6).fill("Summit at 4,270 m")).success).toBe(true);
    expect(h.safeParse(Array(7).fill("x")).success).toBe(false);
    expect(h.safeParse(["x".repeat(161)]).success).toBe(false);
    expect(h.safeParse([""]).success).toBe(false);
  });

  it("can be changed on update", () => {
    expect(UpdateMasterTrekSchema.safeParse({ highlights: ["New line"], summary: null }).success).toBe(true);
  });
});

describe("createMasterTrek", () => {
  it("stores summary and highlights", async () => {
    await createMasterTrek(
      { ...baseInput, summary: "A crossover from green Kullu to barren Spiti.", highlights: ["Chandratal lake"] } as never,
      "admin",
    ).catch(() => undefined);

    expect(TrekRepo.createMasterTrekRepo).toHaveBeenCalledWith(
      expect.objectContaining({
        summary: "A crossover from green Kullu to barren Spiti.",
        highlights: ["Chandratal lake"],
      }),
    );
  });

  it("defaults to no summary and an empty highlights list", async () => {
    await createMasterTrek(baseInput as never, "admin").catch(() => undefined);

    expect(TrekRepo.createMasterTrekRepo).toHaveBeenCalledWith(
      expect.objectContaining({ summary: null, highlights: [] }),
    );
  });
});
