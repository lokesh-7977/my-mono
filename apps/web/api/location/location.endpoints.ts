export const locationEndpoints = {
  pageBySlug: (slug: string) => ({
    key: "location-page-by-slug",
    endpoint: `/location/slug/${encodeURIComponent(slug)}`,
  }),
} as const;
