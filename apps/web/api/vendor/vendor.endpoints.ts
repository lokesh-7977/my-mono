export const vendorEndpoints = {
  publicProfile: (vendorId: string) => ({ endpoint: `/vendor/${encodeURIComponent(vendorId)}/public-profile` }),
} as const;
