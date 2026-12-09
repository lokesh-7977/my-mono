export const locationEndpoints = {
  children: (id: string) => ({
    key: "location-children",
    endpoint: `/location/${encodeURIComponent(id)}/children`,
  }),
} as const;

/** Root of the Indian hierarchy: its children are the states and union territories. */
export const INDIA_LOCATION_ID = "COUNTRY:IN";
