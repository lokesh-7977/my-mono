import { apiRequest } from "../service/api-handler";
import { packageEndpoints } from "./package.endpoints";
import type { PackageCreationContext } from "./package.types";

/** Approved vendors only (403 otherwise). */
export async function getPackageCreationContexts(accessToken: string): Promise<PackageCreationContext[]> {
  return apiRequest<PackageCreationContext[]>({ url: packageEndpoints.creationContexts.endpoint, headers: { Authorization: `Bearer ${accessToken}` } });
}
