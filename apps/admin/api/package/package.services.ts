"use client";

import { skipToken, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth/auth-context";
import {
  addPackageItineraryDay,
  createPackage,
  createPackageItinerary,
  deletePackageItineraryDay,
  getPackageCreationContexts,
  getPackageRoutes,
  getRouteTemplate,
  updatePackageBasics,
  updatePackageInclusions,
  updatePackageItineraryDay,
} from "./package.api";
import type { ItineraryDayInput, PackageDraft, PackageItinerary, RouteTemplate, UpdatePackageBasicsInput, UpdatePackageInclusionsInput } from "./package.types";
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

const draftKey = (id: string) => [packageEndpoints.draft(id).key, id];

/**
 * The draft being built in this visit. The API can't return a draft to its owner yet
 * (package-create-checklist.md §1), so this reads only what create/save responses put in the
 * cache: after a reload it is empty. Swap skipToken for a GET when the endpoint ships.
 */
export function usePackageDraft(id: string | null) {
  return useQuery<PackageDraft>({ queryKey: draftKey(id ?? ""), queryFn: skipToken, enabled: id !== null });
}

/** POST /api/package: a draft on the chosen master trek. Caches it for the next steps. */
export function useCreatePackage() {
  const { getAccessToken } = useAuth();
  const queryClient = useQueryClient();
  return useMutation<PackageDraft, Error, string>({
    mutationFn: async (masterTrekId) => createPackage(masterTrekId, await getAccessToken()),
    onSuccess: (draft) => queryClient.setQueryData(draftKey(draft.id), draft),
  });
}

/** PATCH /api/package/{id}/basics. The response replaces the cached draft's basics. */
export function useUpdatePackageBasics(id: string) {
  const { getAccessToken } = useAuth();
  const queryClient = useQueryClient();
  return useMutation<PackageDraft, Error, UpdatePackageBasicsInput>({
    mutationFn: async (input) => updatePackageBasics(id, input, await getAccessToken()),
    onSuccess: (draft) => queryClient.setQueryData<PackageDraft>(draftKey(id), (current) => ({ ...current, ...draft })),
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

const itineraryKey = (id: string) => [packageEndpoints.itinerary(id).key, id];

/**
 * The package's saved itinerary in this visit. Like the draft, the API can't return it to its owner
 * yet (package-create-checklist.md §1), so this reads only what saves put in the cache.
 */
export function usePackageItinerary(id: string) {
  return useQuery<PackageItinerary>({ queryKey: itineraryKey(id), queryFn: skipToken });
}

/** One save of the itinerary: the first one creates it from a route; later ones change single days. */
export type ItinerarySave =
  | { kind: "create"; routeId: string; days: ItineraryDayInput[] }
  | { kind: "update"; remove: string[]; update: Array<{ id: string; input: Partial<ItineraryDayInput> }>; add: ItineraryDayInput[] };

/**
 * Save the itinerary. Updates run removals first, then changes in day order, then additions, so a
 * day number is always free when a day moves to it (day numbers are unique per package). The cache
 * keeps what was saved, also after a failure, so a retry only redoes the rest.
 */
export function useSaveItinerary(id: string) {
  const { getAccessToken } = useAuth();
  const queryClient = useQueryClient();
  return useMutation<void, Error, ItinerarySave>({
    mutationFn: async (save) => {
      const store = (update: (current: PackageItinerary) => PackageItinerary) => {
        const next = update(queryClient.getQueryData<PackageItinerary>(itineraryKey(id)) ?? { routeId: null, days: [] });
        const days = [...next.days].sort((a, b) => a.dayNumber - b.dayNumber);
        queryClient.setQueryData<PackageItinerary>(itineraryKey(id), { ...next, days });
        // The API sets the package's duration from its days; keep the cached draft in step.
        queryClient.setQueryData<PackageDraft>(draftKey(id), (draft) => (draft ? { ...draft, durationDays: days.length || null } : draft));
      };
      const run = async <T,>(label: string, request: (token: string) => Promise<T>) => {
        try {
          return await request(await getAccessToken());
        } catch (err) {
          throw new Error(`Could not save ${label}: ${err instanceof Error ? err.message : "try again."}`);
        }
      };

      if (save.kind === "create") {
        const created = await run("the itinerary", (token) => createPackageItinerary(id, { routeId: save.routeId, days: save.days }, token));
        store(() => ({ routeId: created.routeId, days: created.days }));
        return;
      }
      for (const dayId of save.remove) {
        await run("a removed day", (token) => deletePackageItineraryDay(id, dayId, token));
        store((current) => ({ ...current, days: current.days.filter((day) => day.id !== dayId) }));
      }
      const updates = [...save.update].sort((a, b) => (a.input.dayNumber ?? 0) - (b.input.dayNumber ?? 0));
      for (const { id: dayId, input } of updates) {
        const day = await run(`day ${input.dayNumber ?? ""}`.trim(), (token) => updatePackageItineraryDay(id, dayId, input, token));
        store((current) => ({ ...current, days: current.days.map((existing) => (existing.id === dayId ? day : existing)) }));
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
    mutationFn: async (input) => updatePackageInclusions(id, input, await getAccessToken()),
    onSuccess: (saved) => queryClient.setQueryData<PackageDraft>(draftKey(id), (current) => (current ? { ...current, ...saved } : current)),
  });
}
