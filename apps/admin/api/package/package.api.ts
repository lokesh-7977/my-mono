import { apiRequest } from "../service/api-handler";
import { packageEndpoints } from "./package.endpoints";
import type { PackageCreationContext, PackageDraft, UpdatePackageBasicsInput } from "./package.types";

/** Approved vendors only (403 otherwise). */
export async function getPackageCreationContexts(accessToken: string): Promise<PackageCreationContext[]> {
  return apiRequest<PackageCreationContext[]>({ url: packageEndpoints.creationContexts.endpoint, headers: { Authorization: `Bearer ${accessToken}` } });
}

/** Create a draft package on a master trek, owned by the vendor (no teamId until team accounts ship). */
export async function createPackage(masterTrekId: string, accessToken: string): Promise<PackageDraft> {
  return apiRequest<PackageDraft>({ url: packageEndpoints.create.endpoint, method: "POST", data: { masterTrekId }, headers: { Authorization: `Bearer ${accessToken}` } });
}

/** Save the Basics step (owner only). */
export async function updatePackageBasics(id: string, input: UpdatePackageBasicsInput, accessToken: string): Promise<PackageDraft> {
  return apiRequest<PackageDraft>({ url: packageEndpoints.basics(id).endpoint, method: "PATCH", data: input, headers: { Authorization: `Bearer ${accessToken}` } });
}
