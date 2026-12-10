import { apiRequestAll } from "../service/api-handler";
import { locationEndpoints } from "./location.endpoints";
import type { LocationChild } from "./location.types";

/** Direct children of a location, one level down, A–Z. The API pages by 20; this fetches every page. */
export async function getLocationChildren(id: string): Promise<LocationChild[]> {
  return apiRequestAll<LocationChild>({ url: locationEndpoints.children(id).endpoint, params: { limit: 20 } });
}
