import { apiRequest } from "../service/api-handler";
import { masterTrekEndpoints } from "./master-trek.endpoints";
import type { VendorMasterTrekPage } from "./master-trek.types";

/** One page (max 20) of active master treks a vendor can build a package on, newest first, optionally filtered by name. */
export async function getVendorMasterTreks(
  { search, cursor }: { search?: string; cursor?: string | null },
  accessToken: string,
): Promise<VendorMasterTrekPage> {
  return apiRequest<VendorMasterTrekPage>({
    url: masterTrekEndpoints.vendorList.endpoint,
    params: { limit: 20, ...(search ? { search } : {}), ...(cursor ? { cursor } : {}) },
    headers: { Authorization: `Bearer ${accessToken}` },
  });
}

/**
 * Admins can't call the vendor list (VENDOR only), so they read the staff list filtered to ACTIVE,
 * returned in the same shape.
 */
export async function getAdminActiveMasterTreks(
  { search, cursor }: { search?: string; cursor?: string | null },
  accessToken: string,
): Promise<VendorMasterTrekPage> {
  const page = await apiRequest<Omit<VendorMasterTrekPage, "counts"> & { counts: Record<string, number> }>({
    url: masterTrekEndpoints.adminList.endpoint,
    params: { limit: 20, status: "ACTIVE", ...(search ? { search } : {}), ...(cursor ? { cursor } : {}) },
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  return { ...page, counts: { active: page.counts.ACTIVE ?? 0, inactive: page.counts.INACTIVE ?? 0 } };
}
