import { cache } from "react";
import { apiRequest, ApiError } from "../service/api-handler";
import { trekEndpoints } from "./trek.endpoints";
import type { Trek, TrekWeather } from "./trek.types";

export { ApiError };

/**
 * Fetches a single master trek by slug for public display.
 * Safe to call from a Server Component during SSR — returns null instead of
 * throwing on a 404 so the page can call notFound() itself.
 * cache(): the page and its metadata share one request.
 */
export const getTrekBySlug = cache(async (slug: string): Promise<Trek | null> => {
  try {
    return await apiRequest<Trek>({
      url: trekEndpoints.bySlug(slug).endpoint,
    });
  } catch (error) {
    if (error instanceof ApiError && error.statusCode === 404) {
      return null;
    }

    throw error;
  }
});

export async function getTrekWeather(slug: string) {
 return apiRequest<TrekWeather>({ url: trekEndpoints.weather(slug).endpoint });
}

export async function getFeaturedTreks() {
 return apiRequest<import("./trek.types").PublicTrekCard[]>({ url: trekEndpoints.featured.endpoint });
}
export async function getPopularTreks() {
 return apiRequest<import("./trek.types").PublicTrekCard[]>({ url: trekEndpoints.popular.endpoint });
}
