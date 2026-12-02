import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../utils/prisma.js", () => ({ prisma: {} }));
vi.mock("../repositories/weather.repository.js");
vi.mock("../lib/weather.provider.js", async (original) => ({
  ...(await original<object>()),
  fetchHistoricalDays: vi.fn(),
  fetchCurrentWeather: vi.fn(),
}));

const WeatherRepo = await import("../repositories/weather.repository.js");
const Provider = await import("../lib/weather.provider.js");
const {
  SOURCE_YEAR_COUNT,
  WEATHER_CACHE_TTL_MS,
  sourceYearsFor,
  riskFromShare,
  buildMonthlyClimate,
  computeClimateProfile,
  recomputeClimateProfileService,
  getTrekWeatherService,
  clearWeatherCache,
} = await import("./weather.service.js");

const now = new Date("2026-12-01T00:00:00Z");

const day = (
  date: string,
  highC: number,
  lowC: number,
  precipMm: number,
) => ({ date, highC, lowC, precipMm });

const climateDays = [
  day("2025-01-15", 8, -2, 40),
  day("2025-02-15", 10, 0, 50),
  day("2025-03-15", 15, 4, 60),
  day("2025-04-15", 18, 7, 70),
  day("2025-05-15", 22, 10, 80),
  day("2025-06-15", 24, 12, 150),
  day("2025-07-15", 28, 20, 300),
  day("2025-08-15", 27, 19, 280),
  day("2025-09-15", 23, 11, 120),
  day("2025-10-15", 18, 6, 60),
  day("2025-11-15", 13, 2, 50),
  day("2025-12-15", 9, -1, 40),
];

beforeEach(() => {
  vi.resetAllMocks();
  clearWeatherCache();
});

describe("climate computation", () => {
  it("uses the last ten complete years", () => {
    expect(SOURCE_YEAR_COUNT).toBe(10);
    expect(sourceYearsFor(now)).toEqual([
      2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025,
    ]);
  });

  it("buckets risk by the agreed shares", () => {
    expect(riskFromShare(0.14, [0.15, 0.3])).toBe("LOW");
    expect(riskFromShare(0.15, [0.15, 0.3])).toBe("MODERATE");
    expect(riskFromShare(0.3, [0.15, 0.3])).toBe("HIGH");
  });

  it("averages observations per month and skips months without temperatures", () => {
    const monthly = buildMonthlyClimate([
      day("2025-03-01", 10, 2, 20),
      day("2025-03-02", 20, 8, 40),
      { date: "2025-04-01", highC: null, lowC: null, precipMm: 90 },
    ]);

    expect(monthly).toEqual([
      { month: 3, avgHighC: 15, avgLowC: 5, precipMm: 30 },
    ]);
  });

  it("derives the ideal window, note and risk scores", () => {
    const profile = computeClimateProfile(
      climateDays,
      [2025],
      null,
      now,
    );

    expect(profile.idealWindow).toBe("March to June & September to November");
    expect(profile.primeWindowNote).toContain("Day temperatures average");
    expect(profile.snowRisk).toBe("MODERATE");
    expect(profile.rainRisk).toBe("HIGH");
    expect(profile.monthly).toHaveLength(12);
    expect(profile.computedAt).toEqual(now);
    expect(profile.sourceYears).toEqual([2025]);
  });

  it("falls back to bestSeason when no month qualifies", () => {
    const profile = computeClimateProfile(
      [
        day("2025-01-01", 2, -10, 400),
        day("2025-02-01", 3, -9, 350),
      ],
      [2025],
      "December to April",
      now,
    );

    expect(profile.idealWindow).toBe("December to April");
  });
});

describe("recomputeClimateProfileService", () => {
  it("stores the computed profile for the trek's coordinates", async () => {
    vi.mocked(WeatherRepo.findTrekForClimateRecompute).mockResolvedValue({
      id: "t1",
      latitude: 32.1,
      longitude: 76.2,
      bestSeason: null,
    } as never);
    vi.mocked(Provider.fetchHistoricalDays).mockResolvedValue(climateDays as never);
    vi.mocked(WeatherRepo.saveClimateProfile).mockImplementation(
      async (id: string, profile: never) => ({ id, climateProfile: profile }) as never,
    );

    await recomputeClimateProfileService("t1", now);

    expect(Provider.fetchHistoricalDays).toHaveBeenCalledWith(32.1, 76.2, 2016, 2025);
    expect(WeatherRepo.saveClimateProfile).toHaveBeenCalledWith(
      "t1",
      expect.objectContaining({ snowRisk: "MODERATE", rainRisk: "HIGH" }),
    );
  });

  it("404s a missing trek and 400s one without coordinates", async () => {
    vi.mocked(WeatherRepo.findTrekForClimateRecompute).mockResolvedValue(null as never);
    await expect(recomputeClimateProfileService("t1", now)).rejects.toMatchObject({ statusCode: 404 });

    vi.mocked(WeatherRepo.findTrekForClimateRecompute).mockResolvedValue({
      id: "t1",
      latitude: null,
      longitude: null,
      bestSeason: null,
    } as never);
    await expect(recomputeClimateProfileService("t1", now)).rejects.toMatchObject({ statusCode: 400 });
  });

  it("returns 502 when the provider fails", async () => {
    vi.mocked(WeatherRepo.findTrekForClimateRecompute).mockResolvedValue({
      id: "t1",
      latitude: 32.1,
      longitude: 76.2,
      bestSeason: null,
    } as never);
    vi.mocked(Provider.fetchHistoricalDays).mockRejectedValue(new Error("down"));

    await expect(recomputeClimateProfileService("t1", now)).rejects.toMatchObject({ statusCode: 502 });
    expect(WeatherRepo.saveClimateProfile).not.toHaveBeenCalled();
  });
});

describe("getTrekWeatherService", () => {
  const trek = {
    id: "t1",
    latitude: 32.1,
    longitude: 76.2,
    bestSeason: null,
    climateProfile: computeClimateProfile(climateDays, [2025], null, now),
  };

  it("returns the stored climate and a live snapshot", async () => {
    vi.mocked(WeatherRepo.findTrekWeatherBySlug).mockResolvedValue(trek as never);
    vi.mocked(Provider.fetchCurrentWeather).mockResolvedValue({
      temperatureC: 18,
      condition: "Sunny",
      fetchedAt: now.toISOString(),
    });

    expect(await getTrekWeatherService("hampta", now)).toMatchObject({
      climate: { sourceYears: [2025] },
      current: { temperatureC: 18, condition: "Sunny" },
    });
  });

  it("returns current null when the provider is down", async () => {
    vi.mocked(WeatherRepo.findTrekWeatherBySlug).mockResolvedValue(trek as never);
    vi.mocked(Provider.fetchCurrentWeather).mockRejectedValue(new Error("down"));

    expect(await getTrekWeatherService("hampta", now)).toMatchObject({
      climate: { sourceYears: [2025] },
      current: null,
    });
  });

  it("caches a successful snapshot for thirty minutes", async () => {
    vi.mocked(WeatherRepo.findTrekWeatherBySlug).mockResolvedValue(trek as never);
    vi.mocked(Provider.fetchCurrentWeather).mockResolvedValue({
      temperatureC: 18,
      condition: "Sunny",
      fetchedAt: now.toISOString(),
    });

    await getTrekWeatherService("hampta", now);
    await getTrekWeatherService("hampta", new Date(now.getTime() + 60_000));

    expect(WEATHER_CACHE_TTL_MS).toBe(1_800_000);
    expect(Provider.fetchCurrentWeather).toHaveBeenCalledTimes(1);
  });

  it("404s a missing or inactive trek", async () => {
    vi.mocked(WeatherRepo.findTrekWeatherBySlug).mockResolvedValue(null as never);
    await expect(getTrekWeatherService("nope", now)).rejects.toMatchObject({ statusCode: 404 });
  });
});
