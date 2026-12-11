import { apiRequest, apiRequestPage, type ApiPage } from "../service/api-handler";
import { locationEndpoints } from "./location.endpoints";
import type { LocationChild, LocationDetail, LocationSearchResult } from "./location.types";

/** One page (max 20) of a location's direct children, A–Z, optionally filtered by name. Pass the previous page's nextCursor to continue. */
export async function getLocationChildren(id: string, { search, cursor }: { search?: string; cursor?: string | null } = {}): Promise<ApiPage<LocationChild>> {
  return apiRequestPage<LocationChild>({
    url: locationEndpoints.children(id).endpoint,
    params: { limit: 20, ...(search ? { search } : {}), ...(cursor ? { cursor } : {}) },
  });
}

/**
 * One page (max 20) of places, A–Z, each with its parents (for "Chamoli, Uttarakhand"): matching
 * a name, and/or inside a place (withinId: the place and everything under it).
 */
export async function searchLocations({ search, withinId, cursor }: { search: string; withinId?: string; cursor?: string | null }): Promise<ApiPage<LocationSearchResult>> {
  return apiRequestPage<LocationSearchResult>({
    url: locationEndpoints.search.endpoint,
    params: { limit: 20, ...(search ? { search } : {}), ...(withinId ? { withinId } : {}), ...(cursor ? { cursor } : {}) },
  });
}

/** A place with its breadcrumb up to the country. */
export async function getLocation(id: string): Promise<LocationDetail> {
  return apiRequest<LocationDetail>({ url: locationEndpoints.byId(id).endpoint });
}
