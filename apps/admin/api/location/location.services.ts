"use client";

import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { getLocation, getLocationChildren, searchLocations } from "./location.api";
import { INDIA_LOCATION_ID, locationEndpoints } from "./location.endpoints";

/**
 * States and union territories of India, searched on the server and loaded a page
 * at a time (call fetchNextPage as the list scrolls). Reference data: cached for the session.
 */
export function useIndianStates(search = "") {
  return useInfiniteQuery({
    queryKey: [locationEndpoints.children(INDIA_LOCATION_ID).key, INDIA_LOCATION_ID, search],
    queryFn: ({ pageParam }) => getLocationChildren(INDIA_LOCATION_ID, { search, cursor: pageParam }),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => (page.hasNextPage ? page.nextCursor : undefined),
    select: (data) => data.pages.flatMap((page) => page.items),
    // Keep showing the last results while a new search loads.
    placeholderData: keepPreviousData,
    staleTime: Infinity,
  });
}

/**
 * Places of any level (state, district, town…), a page at a time: those matching the search, or,
 * with no search, those inside withinId (a default list near something). Idle when neither is set.
 */
export function useLocationSearch(search: string, withinId?: string) {
  const within = search ? undefined : withinId;
  return useInfiniteQuery({
    queryKey: [locationEndpoints.search.key, search, within ?? null],
    queryFn: ({ pageParam }) => searchLocations({ search, withinId: within, cursor: pageParam }),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => (page.hasNextPage ? page.nextCursor : undefined),
    select: (data) => data.pages.flatMap((page) => page.items),
    enabled: search.length > 0 || within !== undefined,
    placeholderData: keepPreviousData,
    staleTime: 5 * 60 * 1000,
  });
}

/** A place and its breadcrumb (itself up to the country). Reference data: cached for the session. */
export function useLocation(id: string | undefined) {
  return useQuery({
    queryKey: [locationEndpoints.byId(id ?? "").key, id],
    queryFn: () => getLocation(id!),
    enabled: !!id,
    staleTime: Infinity,
  });
}
