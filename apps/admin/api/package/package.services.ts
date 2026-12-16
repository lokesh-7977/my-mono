"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth/auth-context";
import { runInParallel } from "@/lib/run-in-parallel";
import {
  addPackageItineraryDay,
  cancelDeparture,
  cancelDepartures,
  createDeparture,
  createPackage,
  createPackageItinerary,
  deletePackageItineraryDay,
  getBookingInsights,
  getDepartures,
  getMyActivities,
  getPackage,
  getPackageCreationContexts,
  getPackageRoutes,
  getRouteTemplate,
  openDeparture,
  publishPackage,
  updateDeparture,
  updatePackageBasics,
  updatePackageInclusions,
  updatePackageItineraryDay,
} from "./package.api";
import type { ActivityState, Departure, DepartureUpdate, ItineraryDayInput, ItineraryType, MyActivitiesPage, MyActivitiesQuery, MyActivity, NewDeparture, PackageDraft, PackageItinerary, RouteTemplate, UpdatePackageBasicsInput, UpdatePackageInclusionsInput } from "./package.types";
import { packageEndpoints } from "./package.endpoints";

/** Who the vendor can create packages as, and the hardest trek each may offer. Changes rarely: cached for 5 minutes. */
export function usePackageCreationContexts({ enabled = true } = {}) {
  const { getAccessToken } = useAuth();
  return useQuery({
    enabled,
    queryKey: [packageEndpoints.creationContexts.key],
    queryFn: async () => getPackageCreationContexts(await getAccessToken()),
    staleTime: 5 * 60 * 1000,
  });
}

export function activityState({ status, nextSchedule }: { status: MyActivity["status"]; nextSchedule: unknown }): ActivityState {
  if (status === "DRAFT") return "DRAFT";
  return status === "PUBLISHED" && nextSchedule ? "ACTIVE" : "INACTIVE";
}

/**
 * One page of active or inactive packages. The API filters by stored status only, which can't tell
 * them apart, so this reads every non-draft package and pages here (my-activities-checklist.md §2).
 */
async function getActivitiesByState(state: ActivityState, { search, page, limit }: MyActivitiesQuery, token: string): Promise<MyActivitiesPage> {
  const readAll = async (status: "PUBLISHED" | "INACTIVE") => {
    const found: MyActivity[] = [];
    for (let next = 1, more = true; more; next++) {
      const result = await getMyActivities({ search, status, page: next, limit: 20 }, token);
      found.push(...result.items);
      more = result.pagination.hasNextPage;
    }
    return found;
  };
  const lists = await Promise.all([readAll("PUBLISHED"), state === "INACTIVE" ? readAll("INACTIVE") : []]);
  // Ids are time-ordered, so this is newest first, like the API's own order.
  const matching = lists.flat().filter((activity) => activityState(activity) === state).sort((a, b) => (a.id < b.id ? 1 : -1));
  const total = matching.length;
  return {
    items: matching.slice((page - 1) * limit, page * limit),
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit), hasNextPage: page * limit < total },
  };
}

/** The vendor's packages. Refetched on every visit, so a package just saved or published shows up to date. */
export function useMyActivities({ state, ...query }: Omit<MyActivitiesQuery, "status"> & { state?: ActivityState }) {
  const { getAccessToken } = useAuth();
  return useQuery({
    queryKey: [packageEndpoints.myActivities.key, state, query],
    queryFn: async () => {
      const token = await getAccessToken();
      if (state === "ACTIVE" || state === "INACTIVE") return getActivitiesByState(state, query, token);
      return getMyActivities({ ...query, status: state }, token);
    },
    placeholderData: keepPreviousData,
    staleTime: 0,
  });
}

/**
 * One package for My Activities and its own page. For the cards: photo, place, distance and altitude. The list leaves these out, so each card
 * loads its package until it has them (my-activities-checklist.md §1). Kept apart from
 * usePackageDraft's copy, which the wizard edits and never refetches.
 */
export function useActivityDetails(id: string) {
  const { getAccessToken } = useAuth();
  return useQuery({
    queryKey: ["package-activity-details", id],
    queryFn: async () => getPackage(id, await getAccessToken()),
    staleTime: 0,
  });
}

/** Marks the saves of a step with a form (and publishing), so the top bar knows one is running. */
export const packageSaveKey = ["package-save"];

const draftKey = (id: string) => [packageEndpoints.draft(id).key, id];

/**
 * The draft being built: the one source for every step, loaded once. Saves merge their response
 * into it, so it is never refetched while the vendor works (a late response would undo a save).
 */
export function usePackageDraft(id: string | null) {
  const { getAccessToken } = useAuth();
  return useQuery<PackageDraft>({
    queryKey: draftKey(id ?? ""),
    queryFn: async () => getPackage(id!, await getAccessToken()),
    enabled: id !== null,
    staleTime: Infinity,
  });
}

/**
 * POST /api/package: a draft on the chosen master trek. Returns its id; usePackageDraft loads it.
 * The API copies the trek's description into it, but the intro must be the vendor's own, so it is
 * cleared here until the API stops copying it (package-create-checklist.md §12).
 */
export function useCreatePackage() {
  const { getAccessToken } = useAuth();
  return useMutation<{ id: string }, Error, string>({
    mutationFn: async (masterTrekId) => {
      const token = await getAccessToken();
      const created = await createPackage(masterTrekId, token);
      // The draft exists by now: failing here would only make the vendor create a second one.
      await updatePackageBasics(created.id, { description: "" }, token).catch(() => undefined);
      return created;
    },
  });
}

/** PATCH /api/package/{id}/basics. The response replaces the cached draft's basics. */
export function useUpdatePackageBasics(id: string) {
  const { getAccessToken } = useAuth();
  const queryClient = useQueryClient();
  return useMutation<Partial<PackageDraft>, Error, UpdatePackageBasicsInput>({
    mutationKey: packageSaveKey,
    mutationFn: async (input) => updatePackageBasics(id, input, await getAccessToken()),
    onSuccess: (saved) => queryClient.setQueryData<PackageDraft>(draftKey(id), (current) => (current ? { ...current, ...saved } : current)),
  });
}

/** The master trek's routes the vendor can start the itinerary from. */
export function usePackageRoutes(id: string) {
  const { getAccessToken } = useAuth();
  return useQuery({
    queryKey: [packageEndpoints.routes(id).key, id],
    queryFn: async () => getPackageRoutes(id, await getAccessToken()),
    staleTime: 5 * 60 * 1000,
  });
}

/** A route's template days. Cached per route, so switching between routes to compare them is instant. */
export function useRouteTemplate(id: string, routeId: string | null) {
  const { getAccessToken } = useAuth();
  return useQuery<RouteTemplate>({
    queryKey: [packageEndpoints.routeTemplate(id, routeId ?? "").key, id, routeId],
    queryFn: async () => getRouteTemplate(id, routeId!, await getAccessToken()),
    enabled: routeId !== null,
    staleTime: 5 * 60 * 1000,
  });
}

/** One save of the itinerary: the first one creates it (from a route, or from scratch); later ones change single days. */
export type ItinerarySave =
  | { kind: "create"; routeId: string | null; itineraryType: ItineraryType; days: ItineraryDayInput[] }
  | { kind: "update"; remove: string[]; update: Array<{ id: string; input: Partial<ItineraryDayInput> }>; add: ItineraryDayInput[]; retime: Array<{ id: string; time: string }> };

/**
 * Save the itinerary. Updates run removals first, then changes in day order, then additions, so a
 * day number is always free when a day moves to it (day numbers are unique per package). Stop times go
 * on their own after the updates, in the order given: the API refuses any step that puts stops out of
 * time order. The cache keeps what was saved, also after a failure, so a retry only redoes the rest.
 */
export function useSaveItinerary(id: string) {
  const { getAccessToken } = useAuth();
  const queryClient = useQueryClient();
  return useMutation<void, Error, ItinerarySave>({
    mutationFn: async (save) => {
      const store = (update: (current: PackageItinerary) => PackageItinerary) =>
        queryClient.setQueryData<PackageDraft>(draftKey(id), (draft) => {
          if (!draft) return draft;
          const next = update({ routeId: draft.routeId, itineraryType: draft.itineraryType, days: draft.itineraryDays });
          const days = [...next.days].sort((a, b) => a.dayNumber - b.dayNumber);
          // The API sets the package's duration from its days; keep the cached draft in step.
          const durationDays = next.itineraryType === "SINGLE_DAY" ? Math.min(days.length, 1) : days.length;
          return { ...draft, routeId: next.routeId, itineraryType: next.itineraryType, itineraryDays: days, durationDays: durationDays || null };
        });
      const run = async <T,>(label: string, request: (token: string) => Promise<T>) => {
        try {
          return await request(await getAccessToken());
        } catch (err) {
          throw new Error(`Could not save ${label}: ${err instanceof Error ? err.message : "try again."}`);
        }
      };

      if (save.kind === "create") {
        const { itineraryType, days } = save;
        const created = await run("the itinerary", (token) => createPackageItinerary(id, { routeId: save.routeId ?? undefined, itineraryType, days }, token));
        store(() => ({ routeId: created.routeId, itineraryType: created.itineraryType, days: created.days }));
        return;
      }
      for (const dayId of save.remove) {
        await run("a removed day", (token) => deletePackageItineraryDay(id, dayId, token));
        store((current) => ({ ...current, days: current.days.filter((day) => day.id !== dayId) }));
      }
      const updates = [...save.update].sort((a, b) => (a.input.dayNumber ?? 0) - (b.input.dayNumber ?? 0));
      for (const { id: dayId, input } of updates) {
        const day = await run(`day ${input.dayNumber ?? ""}`.trim(), (token) => updatePackageItineraryDay(id, dayId, input, token));
        store((current) => ({ ...current, days: current.days.map((existing) => (existing.id === dayId ? { ...existing, ...day } : existing)) }));
      }
      for (const { id: dayId, time } of save.retime) {
        const day = await run("a stop's time", (token) => updatePackageItineraryDay(id, dayId, { time }, token));
        store((current) => ({ ...current, days: current.days.map((existing) => (existing.id === dayId ? { ...existing, ...day } : existing)) }));
      }
      for (const input of save.add) {
        const day = await run(`day ${input.dayNumber}`, (token) => addPackageItineraryDay(id, input, token));
        store((current) => ({ ...current, days: [...current.days, day] }));
      }
    },
  });
}

/** PATCH /api/package/{id}/inclusions. The saved lists are merged into the cached draft. */
export function useUpdatePackageInclusions(id: string) {
  const { getAccessToken } = useAuth();
  const queryClient = useQueryClient();
  return useMutation<Partial<PackageDraft>, Error, UpdatePackageInclusionsInput>({
    mutationKey: packageSaveKey,
    mutationFn: async (input) => updatePackageInclusions(id, input, await getAccessToken()),
    onSuccess: (saved) => queryClient.setQueryData<PackageDraft>(draftKey(id), (current) => (current ? { ...current, ...saved } : current)),
  });
}

/** POST /api/package/{id}/publish. The cached draft gets its new status. */
export function usePublishPackage(id: string) {
  const { getAccessToken } = useAuth();
  const queryClient = useQueryClient();
  return useMutation<Pick<PackageDraft, "status">, Error, void>({
    mutationKey: packageSaveKey,
    mutationFn: async () => publishPackage(id, await getAccessToken()),
    onSuccess: ({ status }) => queryClient.setQueryData<PackageDraft>(draftKey(id), (current) => (current ? { ...current, status } : current)),
  });
}

const departuresKey = (id: string) => [packageEndpoints.schedules(id).key, id];
const insightsKey = (id: string) => [packageEndpoints.bookings.key, id];

export function useDepartures(id: string) {
  const { getAccessToken } = useAuth();
  return useQuery({ queryKey: departuresKey(id), queryFn: async () => getDepartures(id, await getAccessToken()), staleTime: 0 });
}

export function useBookingInsights(id: string) {
  const { getAccessToken } = useAuth();
  return useQuery({ queryKey: insightsKey(id), queryFn: async () => getBookingInsights(id, await getAccessToken()), staleTime: 0 });
}

/** Load a package's departures and totals again, after changing them. */
function useRefreshDepartures(id: string) {
  const queryClient = useQueryClient();
  return async () => {
    await Promise.all([departuresKey(id), insightsKey(id)].map((queryKey) => queryClient.invalidateQueries({ queryKey })));
  };
}

/** One save of the departure calendar. */
export interface DeparturesSave {
  create: NewDeparture[];
  update: Array<{ departure: Departure; input: DepartureUpdate }>;
  /** Saved before, but not open for booking. */
  open: Departure[];
}

/** Dates saved at the same time. */
const DATES_AT_ONCE = 5;

/**
 * Save the calendar: new departures are created and opened for booking. The API takes one departure
 * per request, and opening is another, so dates are sent a few at a time (my-activities-checklist.md
 * §5 asks for one request). The departures are loaded again after a failure too, so a retry only
 * redoes the rest.
 */
export function useSaveDepartures(id: string) {
  const { getAccessToken } = useAuth();
  const refresh = useRefreshDepartures(id);
  return useMutation<void, Error, DeparturesSave>({
    mutationFn: async ({ create, update, open }) => {
      const run = async <T,>(startDate: string, request: (token: string) => Promise<T>) => {
        try {
          return await request(await getAccessToken());
        } catch (err) {
          const day = new Date(startDate).toLocaleDateString("en-IN", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" });
          throw new Error(`Could not save ${day}: ${err instanceof Error ? err.message : "try again."}`);
        }
      };
      await runInParallel(update, DATES_AT_ONCE, ({ departure, input }) => run(departure.startDate, (token) => updateDeparture(id, departure.id, input, token)));
      await runInParallel(open, DATES_AT_ONCE, ({ id: scheduleId, startDate }) => run(startDate, (token) => openDeparture(id, scheduleId, token)));
      if (create.length === 0) return;

      // The API allows several departures on one day. Check what is saved, so a retry after a lost response can't double one.
      const saved = await getDepartures(id, await getAccessToken());
      await runInParallel(create, DATES_AT_ONCE, async (input) => {
        const existing = saved.find((departure) => departure.status !== "CANCELLED" && departure.startDate === input.startDate);
        if (existing && existing.status !== "DRAFT") return;
        const { id: scheduleId } = existing ?? (await run(input.startDate, (token) => createDeparture(id, input, token)));
        await run(input.startDate, (token) => openDeparture(id, scheduleId, token));
      });
    },
    onSettled: refresh,
  });
}

/** Cancel several departures nobody has booked. */
export function useCancelDepartures(id: string) {
  const { getAccessToken } = useAuth();
  return useMutation<void, Error, { scheduleIds: string[]; reason: string }>({
    mutationFn: async ({ scheduleIds, reason }) => cancelDepartures(id, scheduleIds, reason, await getAccessToken()),
    onSuccess: useRefreshDepartures(id),
  });
}

export type DepartureChange = { scheduleId: string } & ({ update: DepartureUpdate } | { cancelReason: string });

/** Change a departure's price or group size, or cancel it. The departures and totals are loaded again afterwards. */
export function useChangeDeparture(id: string) {
  const { getAccessToken } = useAuth();
  return useMutation<void, Error, DepartureChange>({
    mutationFn: async (change) => {
      const token = await getAccessToken();
      if ("update" in change) return updateDeparture(id, change.scheduleId, change.update, token);
      return cancelDeparture(id, change.scheduleId, change.cancelReason, token);
    },
    onSuccess: useRefreshDepartures(id),
  });
}
