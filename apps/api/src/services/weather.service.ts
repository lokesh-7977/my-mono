import {
  fetchCurrentWeather,
  fetchHistoricalDays,
  type HistoricalDay,
} from "../lib/weather.provider.js";
import {
  findTrekForClimateRecompute,
  findTrekWeatherBySlug,
  saveClimateProfile,
} from "../repositories/weather.repository.js";
import type {
  ClimateProfile,
  CurrentWeather,
  MonthlyClimate,
  TrekWeather,
  WeatherRiskLevel,
} from "../types/weather.js";
import { CustomError } from "../utils/custom-error.js";
import { logger } from "../utils/logger.js";

export const SOURCE_YEAR_COUNT = 10;
export const WEATHER_CACHE_TTL_MS = 30 * 60 * 1_000;
export const RAIN_MIN_MM = 1;
export const SNOW_MAX_MIN_C = 0;
export const RAIN_RISK_BREAKS = [0.15, 0.3] as const;
export const SNOW_RISK_BREAKS = [0.1, 0.3] as const;
export const IDEAL_HIGH_RANGE = [12, 25] as const;
export const IDEAL_LOW_MIN = 0;
export const IDEAL_PRECIP_MAX_MM = 180;

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const round1 = (value: number) => Math.round(value * 10) / 10;

const average = (values: number[]): number | null =>
  values.length
    ? round1(values.reduce((sum, value) => sum + value, 0) / values.length)
    : null;

export const sourceYearsFor = (now: Date): number[] => {
  const lastComplete = now.getUTCFullYear() - 1;
  return Array.from(
    { length: SOURCE_YEAR_COUNT },
    (_, index) => lastComplete - SOURCE_YEAR_COUNT + 1 + index,
  );
};

export const riskFromShare = (
  share: number,
  breaks: readonly [number, number],
): WeatherRiskLevel =>
  share < breaks[0] ? "LOW" : share < breaks[1] ? "MODERATE" : "HIGH";

export const buildMonthlyClimate = (days: HistoricalDay[]): MonthlyClimate[] => {
  const grouped = new Map<
    number,
    { highs: number[]; lows: number[]; precip: number[] }
  >();

  for (const day of days) {
    const month = Number(day.date.slice(5, 7));

    if (!Number.isInteger(month) || month < 1 || month > 12) continue;

    const entry = grouped.get(month) ?? { highs: [], lows: [], precip: [] };

    if (day.highC !== null) entry.highs.push(day.highC);
    if (day.lowC !== null) entry.lows.push(day.lowC);
    if (day.precipMm !== null) entry.precip.push(day.precipMm);
    grouped.set(month, entry);
  }

  return [...grouped.entries()]
    .sort(([a], [b]) => a - b)
    .flatMap(([month, entry]) => {
      const avgHighC = average(entry.highs);
      const avgLowC = average(entry.lows);

      if (avgHighC === null || avgLowC === null) return [];

      return [
        {
          month,
          avgHighC,
          avgLowC,
          precipMm: average(entry.precip),
        },
      ];
    });
};

const idealMonthsFor = (monthly: MonthlyClimate[]): number[] =>
  monthly
    .filter(
      (entry) =>
        entry.avgHighC >= IDEAL_HIGH_RANGE[0] &&
        entry.avgHighC <= IDEAL_HIGH_RANGE[1] &&
        entry.avgLowC >= IDEAL_LOW_MIN &&
        (entry.precipMm === null || entry.precipMm <= IDEAL_PRECIP_MAX_MM),
    )
    .map((entry) => entry.month);

const buildIdealWindow = (
  monthly: MonthlyClimate[],
  bestSeason: string | null,
): string => {
  const months = idealMonthsFor(monthly);

  if (!months.length) return bestSeason?.trim() || "Year-round";

  const ranges: number[][] = [];

  for (const month of months) {
    const current = ranges.at(-1);

    if (current && month === current[1] + 1) {
      current[1] = month;
    } else {
      ranges.push([month, month]);
    }
  }

  return ranges
    .map(([start, end]) =>
      start === end
        ? MONTH_NAMES[start - 1]
        : `${MONTH_NAMES[start - 1]} to ${MONTH_NAMES[end - 1]}`,
    )
    .join(" & ");
};

const buildPrimeWindowNote = (
  monthly: MonthlyClimate[],
  bestSeason: string | null,
): string | null => {
  if (!monthly.length) return bestSeason?.trim() ?? null;

  const ideal = monthly.filter((entry) =>
    idealMonthsFor(monthly).includes(entry.month),
  );
  const sample = ideal.length ? ideal : monthly;
  const highs = sample.map((entry) => entry.avgHighC);
  const lows = sample.map((entry) => entry.avgLowC);
  const wettest = [...monthly].sort(
    (a, b) => (b.precipMm ?? -1) - (a.precipMm ?? -1),
  )[0];
  const rainNote =
    wettest?.precipMm != null
      ? ` Wettest month is ${MONTH_NAMES[wettest.month - 1]} (${Math.round(wettest.precipMm)} mm).`
      : "";

  return `Day temperatures average ${Math.min(...highs)}–${Math.max(...highs)}°C in the ideal window; nights average ${Math.min(...lows)}–${Math.max(...lows)}°C.${rainNote}`;
};

export const computeClimateProfile = (
  days: HistoricalDay[],
  sourceYears: number[],
  bestSeason: string | null,
  now: Date,
): ClimateProfile => {
  const monthly = buildMonthlyClimate(days);
  const precipDays = days.filter((day) => day.precipMm !== null);
  const coldDays = days.filter((day) => day.lowC !== null);
  const rainShare = precipDays.length
    ? precipDays.filter((day) => day.precipMm! >= RAIN_MIN_MM).length /
      precipDays.length
    : 0;
  const snowShare = coldDays.length
    ? coldDays.filter((day) => day.lowC! <= SNOW_MAX_MIN_C).length /
      coldDays.length
    : 0;

  return {
    idealWindow: buildIdealWindow(monthly, bestSeason),
    primeWindowNote: buildPrimeWindowNote(monthly, bestSeason),
    snowRisk: riskFromShare(snowShare, SNOW_RISK_BREAKS),
    rainRisk: riskFromShare(rainShare, RAIN_RISK_BREAKS),
    monthly,
    computedAt: now,
    sourceYears,
  };
};

export const recomputeClimateProfileService = async (
  trekId: string,
  now: Date = new Date(),
) => {
  const trek = await findTrekForClimateRecompute(trekId);

  if (!trek) throw new CustomError("Trek not found", 404);

  if (trek.latitude === null || trek.longitude === null) {
    throw new CustomError("Trek does not have coordinates", 400);
  }

  const sourceYears = sourceYearsFor(now);

  try {
    const days = await fetchHistoricalDays(
      trek.latitude,
      trek.longitude,
      sourceYears[0],
      sourceYears[sourceYears.length - 1],
    );

    if (!days.length) throw new Error("Weather provider returned no history");

    const profile = computeClimateProfile(
      days,
      sourceYears,
      trek.bestSeason,
      now,
    );

    return saveClimateProfile(trekId, profile);
  } catch (error) {
    logger.warn({ error, trekId }, "Climate profile recomputation failed");
    throw new CustomError("Weather provider unavailable", 502);
  }
};

const currentWeatherCache = new Map<
  string,
  { value: CurrentWeather; expiresAt: number }
>();

export const clearWeatherCache = () => currentWeatherCache.clear();

const getCurrentWeather = async (
  trekId: string,
  latitude: number,
  longitude: number,
  now: Date,
): Promise<CurrentWeather | null> => {
  const cached = currentWeatherCache.get(trekId);

  if (cached && cached.expiresAt > now.getTime()) return cached.value;

  try {
    const value = await fetchCurrentWeather(latitude, longitude, now);
    currentWeatherCache.set(trekId, {
      value,
      expiresAt: now.getTime() + WEATHER_CACHE_TTL_MS,
    });
    return value;
  } catch (error) {
    logger.warn({ error, trekId }, "Live weather fetch failed; returning null");
    return null;
  }
};

export const getTrekWeatherService = async (
  slug: string,
  now: Date = new Date(),
): Promise<TrekWeather> => {
  const trek = await findTrekWeatherBySlug(slug);

  if (!trek) throw new CustomError("Trek not found", 404);

  const climate = (trek.climateProfile ?? null) as ClimateProfile | null;
  const current =
    trek.latitude !== null && trek.longitude !== null
      ? await getCurrentWeather(trek.id, trek.latitude, trek.longitude, now)
      : null;

  return { climate, current };
};
