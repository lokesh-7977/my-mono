export const packageEndpoints = {
  create: { key: "package-create", endpoint: "/package" },
  draft: (id: string) => ({ key: "package-draft", endpoint: `/package/${encodeURIComponent(id)}` }),
  routes: (id: string) => ({ key: "package-routes", endpoint: `/package/${encodeURIComponent(id)}/routes` }),
  routeTemplate: (id: string, routeId: string) => ({ key: "package-route-template", endpoint: `/package/${encodeURIComponent(id)}/itinerary/${encodeURIComponent(routeId)}` }),
  itinerary: (id: string) => ({ key: "package-itinerary", endpoint: `/package/${encodeURIComponent(id)}/itinerary` }),
  itineraryDay: (id: string, dayId: string) => ({ key: "package-itinerary-day", endpoint: `/package/${encodeURIComponent(id)}/itinerary/${encodeURIComponent(dayId)}` }),
  addItineraryDay: (id: string) => ({ key: "package-itinerary-add-day", endpoint: `/package/${encodeURIComponent(id)}/itinerary/day` }),
  inclusions: (id: string) => ({ key: "package-inclusions", endpoint: `/package/${encodeURIComponent(id)}/inclusions` }),
  basics: (id: string) => ({ key: "package-basics", endpoint: `/package/${encodeURIComponent(id)}/basics` }),
  publish: (id: string) => ({ key: "package-publish", endpoint: `/package/${encodeURIComponent(id)}/publish` }),
  myActivities: { key: "package-my-activities", endpoint: "/package/my-activities" },
  creationContexts: { key: "package-creation-contexts", endpoint: "/package/creation-contexts" },
} as const;
