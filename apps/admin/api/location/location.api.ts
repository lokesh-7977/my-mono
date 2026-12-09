import { apiRequest } from "../service/api-handler";
import { locationEndpoints } from "./location.endpoints";
import type { LocationChild } from "./location.types";

/** Direct children of a location, one level down. Public; not paginated. */
export async function getLocationChildren(id: string): Promise<LocationChild[]> {
  return apiRequest<LocationChild[]>({ url: locationEndpoints.children(id).endpoint });
}
