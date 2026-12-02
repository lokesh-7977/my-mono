export type HistoricalDay = {
  date: string;
  highC: number | null;
  lowC: number | null;
  precipMm: number | null;
};

export type ProviderCurrentWeather = {
  temperatureC: number;
  condition: string;
  fetchedAt: string;
};

const ARCHIVE_URL =
  process.env.WEATHER_ARCHIVE_URL ?? "https://archive-api.open-meteo.com/v1/archive";
const FORECAST_URL =
  process.env.WEATHER_FORECAST_URL ?? "https://api.open-meteo.com/v1/forecast";
export const WEATHER_REQUEST_TIMEOUT_MS = 5_000;

const fetchJson = async (url: URL): Promise<any> => {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(WEATHER_REQUEST_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new Error(`Weather provider replied ${response.status}`);
  }

  return response.json();
};

export const fetchHistoricalDays = async (
  latitude: number,
  longitude: number,
  startYear: number,
  endYear: number,
): Promise<HistoricalDay[]> => {
  const url = new URL(ARCHIVE_URL);
  url.searchParams.set("latitude", String(latitude));
  url.searchParams.set("longitude", String(longitude));
  url.searchParams.set("start_date", `${startYear}-01-01`);
  url.searchParams.set("end_date", `${endYear}-12-31`);
  url.searchParams.set(
    "daily",
    "temperature_2m_max,temperature_2m_min,precipitation_sum",
  );
  url.searchParams.set("timezone", "UTC");

  const json = await fetchJson(url);
  const daily = json?.daily;

  if (!Array.isArray(daily?.time)) {
    throw new Error("Malformed historical weather response");
  }

  return daily.time.map((date: string, index: number) => ({
    date,
    highC: daily.temperature_2m_max?.[index] ?? null,
    lowC: daily.temperature_2m_min?.[index] ?? null,
    precipMm: daily.precipitation_sum?.[index] ?? null,
  }));
};

export const weatherCondition = (code: number): string => {
  if (code === 0) return "Sunny";
  if (code === 1 || code === 2) return "Partly Cloudy";
  if (code === 3) return "Cloudy";
  if (code === 45 || code === 48) return "Fog";
  if (code >= 51 && code <= 57) return "Drizzle";
  if (code >= 61 && code <= 67) return "Rain";
  if (code >= 71 && code <= 77) return "Snow";
  if (code >= 80 && code <= 82) return "Showers";
  if (code === 85 || code === 86) return "Snow Showers";
  if (code >= 95) return "Thunderstorm";
  return "Unknown";
};

export const fetchCurrentWeather = async (
  latitude: number,
  longitude: number,
  now: Date = new Date(),
): Promise<ProviderCurrentWeather> => {
  const url = new URL(FORECAST_URL);
  url.searchParams.set("latitude", String(latitude));
  url.searchParams.set("longitude", String(longitude));
  url.searchParams.set("current", "temperature_2m,weather_code");
  url.searchParams.set("forecast_days", "1");
  url.searchParams.set("timezone", "UTC");

  const json = await fetchJson(url);
  const temperature = json?.current?.temperature_2m;
  const code = json?.current?.weather_code;

  if (typeof temperature !== "number" || typeof code !== "number") {
    throw new Error("Malformed current weather response");
  }

  return {
    temperatureC: Math.round(temperature),
    condition: weatherCondition(code),
    fetchedAt: now.toISOString(),
  };
};
