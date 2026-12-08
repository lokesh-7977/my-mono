export const packageEndpoints = {
  enquiries: (id: string) => ({ endpoint: `/package/${encodeURIComponent(id)}/enquiries` }),
  upcomingDepartures: { endpoint: "/package/upcoming-departures" },
  forTrek: (id: string) => ({ endpoint: `/package/master-trek/${encodeURIComponent(id)}` }),
  byId: (id: string) => ({
    key: "package-by-id",
    endpoint: `/package/public/${id}`,
  }),
} as const;
