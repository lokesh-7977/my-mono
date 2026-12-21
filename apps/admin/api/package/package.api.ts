import { apiRequest, apiRequestPage, type ApiPage } from "../service/api-handler";
import { packageEndpoints } from "./package.endpoints";
import type { Departure, DepartureUpdate, ItineraryDay, ItineraryDayInput, ItineraryType, MyActivitiesPage, MyActivitiesQuery, NewDeparture, PackageCreationContext, PackageBookingsPage, PackageDraft, PackageRoute, RouteTemplate, UpdatePackageBasicsInput, UpdatePackageInclusionsInput } from "./package.types";

/** Approved vendors only (403 otherwise). */
export async function getPackageCreationContexts(accessToken: string): Promise<PackageCreationContext[]> {
  return apiRequest<PackageCreationContext[]>({ url: packageEndpoints.creationContexts.endpoint, headers: { Authorization: `Bearer ${accessToken}` } });
}

/** Create a draft package on a master trek, owned by the vendor (no teamId until team accounts ship). Read the rest with getPackage. */
export async function createPackage(masterTrekId: string, accessToken: string): Promise<{ id: string }> {
  return apiRequest<{ id: string }>({ url: packageEndpoints.create.endpoint, method: "POST", data: { masterTrekId }, headers: { Authorization: `Bearer ${accessToken}` } });
}

/** Save the Basics step (owner only). */
export async function updatePackageBasics(id: string, input: UpdatePackageBasicsInput, accessToken: string): Promise<Partial<PackageDraft>> {
  return apiRequest<Partial<PackageDraft>>({ url: packageEndpoints.basics(id).endpoint, method: "PATCH", data: input, headers: { Authorization: `Bearer ${accessToken}` } });
}

const auth = (accessToken: string) => ({ Authorization: `Bearer ${accessToken}` });

/** The vendor's own packages in every status, a page at a time. */
export async function getMyActivities(query: MyActivitiesQuery, accessToken: string): Promise<MyActivitiesPage> {
  return apiRequest<MyActivitiesPage>({ url: packageEndpoints.myActivities.endpoint, params: query, headers: auth(accessToken) });
}

/** A package in any status, for its editors: every step's saved values and its master trek. */
export async function getPackage(id: string, accessToken: string): Promise<PackageDraft> {
  return apiRequest<PackageDraft>({ url: packageEndpoints.draft(id).endpoint, headers: auth(accessToken) });
}

/** The package's master trek routes (first page, max 20: treks have a handful). */
export async function getPackageRoutes(id: string, accessToken: string): Promise<PackageRoute[]> {
  const page = await apiRequestPage<PackageRoute>({ url: packageEndpoints.routes(id).endpoint, params: { limit: 20 }, headers: auth(accessToken) });
  return page.items;
}

/** A route's template days, to prefill the package's itinerary. */
export async function getRouteTemplate(id: string, routeId: string, accessToken: string): Promise<RouteTemplate> {
  return apiRequest<RouteTemplate>({ url: packageEndpoints.routeTemplate(id, routeId).endpoint, headers: auth(accessToken) });
}

/** Create the package's itinerary (once; 409 after). Without a routeId it is the vendor's own, from scratch. */
export async function createPackageItinerary(id: string, input: { routeId?: string; itineraryType: ItineraryType; days: ItineraryDayInput[] }, accessToken: string) {
  return apiRequest<{ packageId: string; routeId: string | null; itineraryType: ItineraryType; days: Array<ItineraryDay & { id: string }> }>({
    url: packageEndpoints.itinerary(id).endpoint, method: "POST", data: input, headers: auth(accessToken),
  });
}

export async function addPackageItineraryDay(id: string, input: ItineraryDayInput, accessToken: string) {
  return apiRequest<ItineraryDay & { id: string }>({ url: packageEndpoints.addItineraryDay(id).endpoint, method: "POST", data: input, headers: auth(accessToken) });
}

export async function updatePackageItineraryDay(id: string, dayId: string, input: Partial<ItineraryDayInput>, accessToken: string) {
  return apiRequest<ItineraryDay & { id: string }>({ url: packageEndpoints.itineraryDay(id, dayId).endpoint, method: "PATCH", data: input, headers: auth(accessToken) });
}

export async function deletePackageItineraryDay(id: string, dayId: string, accessToken: string): Promise<void> {
  await apiRequest<unknown>({ url: packageEndpoints.itineraryDay(id, dayId).endpoint, method: "DELETE", headers: auth(accessToken) });
}

/** Save the Inclusions step (owner only). Returns the saved lists. */
export async function updatePackageInclusions(id: string, input: UpdatePackageInclusionsInput, accessToken: string): Promise<Partial<PackageDraft>> {
  return apiRequest<Partial<PackageDraft>>({ url: packageEndpoints.inclusions(id).endpoint, method: "PATCH", data: input, headers: auth(accessToken) });
}

/** Make the package public. Refused (400) with the list of what is missing when it isn't complete. No departure needed. */
export async function publishPackage(id: string, accessToken: string): Promise<Pick<PackageDraft, "status">> {
  return apiRequest<Pick<PackageDraft, "status">>({ url: packageEndpoints.publish(id).endpoint, method: "POST", headers: auth(accessToken) });
}

/** A package's departures in every status, earliest first. */
export async function getDepartures(id: string, accessToken: string): Promise<Departure[]> {
  const departures: Departure[] = [];
  let cursor: string | undefined;
  do {
    const page: ApiPage<Departure> = await apiRequestPage<Departure>({ url: packageEndpoints.schedules(id).endpoint, params: { limit: 20, cursor }, headers: auth(accessToken) });
    departures.push(...page.items);
    cursor = page.nextCursor ?? undefined;
  } while (cursor);
  return departures;
}

export async function updateDeparture(id: string, scheduleId: string, input: DepartureUpdate, accessToken: string): Promise<void> {
  await apiRequest<unknown>({ url: packageEndpoints.schedule(id, scheduleId).endpoint, method: "PATCH", data: input, headers: auth(accessToken) });
}

/** PUT /api/package/{id}/schedules: departures that failed, by list and position. */
export type CalendarErrors = Array<{ list: "create" | "update"; index: number; message: string }>;

/**
 * Create and change departures in one transaction: if one is refused, nothing is saved, and the error's
 * details carry `errors` (CalendarErrors). New ones are open for booking. Returns every departure.
 */
export async function saveDepartures(id: string, input: { create: NewDeparture[]; update: Array<DepartureUpdate & { id: string }> }, accessToken: string): Promise<Departure[]> {
  return apiRequest<Departure[]>({ url: packageEndpoints.schedules(id).endpoint, method: "PUT", data: input, headers: auth(accessToken) });
}

/** Create a departure. It can't be booked until openDeparture. */
export async function createDeparture(id: string, input: NewDeparture, accessToken: string): Promise<{ id: string }> {
  return apiRequest<{ id: string }>({ url: packageEndpoints.schedules(id).endpoint, method: "POST", data: input, headers: auth(accessToken) });
}

export async function openDeparture(id: string, scheduleId: string, accessToken: string): Promise<void> {
  await apiRequest<unknown>({ url: packageEndpoints.openSchedule(id, scheduleId).endpoint, method: "PATCH", headers: auth(accessToken) });
}

/** As cancelDeparture, for several: all or none. */
export async function cancelDepartures(id: string, scheduleIds: string[], reason: string, accessToken: string): Promise<void> {
  await apiRequest<unknown>({ url: packageEndpoints.bulkCancelSchedules(id).endpoint, method: "POST", data: { scheduleIds, reason }, headers: auth(accessToken) });
}

/** Cancels at once. It refunds and tells nobody, so only use it on departures without bookings. */
export async function cancelDeparture(id: string, scheduleId: string, reason: string, accessToken: string): Promise<void> {
  await apiRequest<unknown>({ url: packageEndpoints.cancelSchedule(id, scheduleId).endpoint, method: "PATCH", data: { reason }, headers: auth(accessToken) });
}

/** One package's booking totals, and how many unpaid bookings each departure has. */
export async function getBookingInsights(id: string, accessToken: string) {
  const getPage = (params: object) =>
    apiRequest<PackageBookingsPage>({ url: packageEndpoints.bookings.endpoint, params: { packageId: id, ...params }, headers: auth(accessToken) });
  const { summary } = await getPage({ limit: 1 });
  const pendingByDeparture: Record<string, number> = {};
  let cursor: string | undefined;
  let more = summary.pendingBookings > 0;
  while (more) {
    const page: PackageBookingsPage = await getPage({ status: "PENDING", limit: 20, cursor });
    for (const { schedule } of page.bookings) pendingByDeparture[schedule.id] = (pendingByDeparture[schedule.id] ?? 0) + 1;
    cursor = page.nextCursor ?? undefined;
    more = page.hasNextPage;
  }
  return { summary, pendingByDeparture };
}
