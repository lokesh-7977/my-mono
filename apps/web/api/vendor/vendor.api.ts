import { apiRequest, ApiError } from "../service/api-handler";
import { vendorEndpoints } from "./vendor.endpoints";
import type { VendorPublicProfile } from "./vendor.types";

/**
 * Public host profile by VendorProfile id. Returns null on a 404 (unknown or
 * not-yet-approved vendor) so the page can call notFound() itself.
 */
export async function getVendorPublicProfile(vendorId: string): Promise<VendorPublicProfile | null> {
  try {
    return await apiRequest<VendorPublicProfile>({ url: vendorEndpoints.publicProfile(vendorId).endpoint });
  } catch (error) {
    if (error instanceof ApiError && error.statusCode === 404) return null;
    throw error;
  }
}
