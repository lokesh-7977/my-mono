export type WeatherRiskLevel = "LOW" | "MODERATE" | "HIGH";

export type MonthlyClimate = {
  month: number;
  avgHighC: number;
  avgLowC: number;
  precipMm: number | null;
};

export type ClimateProfile = {
  idealWindow: string;
  primeWindowNote: string | null;
  snowRisk: WeatherRiskLevel;
  rainRisk: WeatherRiskLevel;
  monthly: MonthlyClimate[];
  computedAt: Date;
  sourceYears: number[];
};

export type CurrentWeather = {
  temperatureC: number;
  condition: string;
  fetchedAt: string;
};

export type TrekWeather = {
  climate: ClimateProfile | null;
  current: CurrentWeather | null;
};
