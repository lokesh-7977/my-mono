export const trekEndpoints = {
  weather: (slug: string) => ({ endpoint: `/master-trek/public/slug/${encodeURIComponent(slug)}/weather` }),
  featured: { endpoint: "/master-trek/public/featured" },
  popular: { endpoint: "/master-trek/public/popular" },
  bySlug: (slug: string) => ({
    key: "trek-by-slug",
    endpoint: `/master-trek/public/slug/${slug}`,
  }),
} as const;
