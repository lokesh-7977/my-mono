import { cache } from "react";
import { apiRequest, ApiError } from "../service/api-handler";
import { packageEndpoints } from "./package.endpoints";
import type { PackageDetail } from "./package.types";

export { ApiError };

/**
 * Fetches a single published package by id for public display.
 * Safe to call from a Server Component during SSR — returns null instead of
 * throwing on a 404 so the page can call notFound() itself.
 * cache(): the page and its metadata share one request.
 */
export const getPackageById = cache(async (id: string): Promise<PackageDetail | null> => {
  try {
    return await apiRequest<PackageDetail>({
      url: packageEndpoints.byId(id).endpoint,
    });
  } catch (error) {
    if (error instanceof ApiError && error.statusCode === 404) {
      return null;
    }

    throw error;
  }
});

/** Login is optional: with an access token the enquiry is linked to the user. */
export async function submitPackageEnquiry(
  { packageId, ...data }: import("./package.types").PackageEnquiryInput,
  accessToken?: string | null,
): Promise<void> {
  await apiRequest({
    url: packageEndpoints.enquiries(packageId).endpoint,
    method: "POST",
    data,
    headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
  });
}

export async function getPackagesForTrek(id: string, params: Record<string, string | string[] | undefined> = {}) {
 return apiRequest<import("./package.types").TrekPackageListing>({ url: packageEndpoints.forTrek(id).endpoint, params: Object.fromEntries(Object.entries(params).filter(([, value]) => value !== "" && value !== undefined)) });
}

/** Open departures, soonest first, one row per schedule. limit: 1-20. */
export async function getUpcomingDepartures(limit = 8) {
  return apiRequest<import("./package.types").UpcomingDeparture[]>({
    url: packageEndpoints.upcomingDepartures.endpoint,
    params: { limit },
  });
}
