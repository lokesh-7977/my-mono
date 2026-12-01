import { apiRequest, ApiError } from "../service/api-handler";
import { locationEndpoints } from "./location.endpoints";
import type { LocationPage } from "./location.types";

export { ApiError };

/**
 * Fetches everything the /location/{slug} page needs.
 * Returns null on a 404 so the page can call notFound() itself.
 */
export async function getLocationPageBySlug(slug: string): Promise<LocationPage | null> {
  try {
    return await apiRequest<LocationPage>({
      url: locationEndpoints.pageBySlug(slug).endpoint,
    });
  } catch (error) {
    if (error instanceof ApiError && error.statusCode === 404) {
      return null;
    }

    throw error;
  }
}
