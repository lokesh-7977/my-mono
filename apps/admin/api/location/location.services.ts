"use client";

import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import { getLocationChildren } from "./location.api";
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
