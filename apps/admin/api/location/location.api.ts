import { apiRequestPage, type ApiPage } from "../service/api-handler";
import { locationEndpoints } from "./location.endpoints";
import type { LocationChild } from "./location.types";

/** One page (max 20) of a location's direct children, A–Z, optionally filtered by name. Pass the previous page's nextCursor to continue. */
export async function getLocationChildren(id: string, { search, cursor }: { search?: string; cursor?: string | null } = {}): Promise<ApiPage<LocationChild>> {
  return apiRequestPage<LocationChild>({
    url: locationEndpoints.children(id).endpoint,
    params: { limit: 20, ...(search ? { search } : {}), ...(cursor ? { cursor } : {}) },
  });
}
