"use client";

import { useQuery } from "@tanstack/react-query";
import { getLocationChildren } from "./location.api";
import { INDIA_LOCATION_ID, locationEndpoints } from "./location.endpoints";

/** States and union territories of India. Reference data: cached for the session. */
export function useIndianStates() {
  return useQuery({
    queryKey: [locationEndpoints.children(INDIA_LOCATION_ID).key, INDIA_LOCATION_ID],
    queryFn: () => getLocationChildren(INDIA_LOCATION_ID),
    staleTime: Infinity,
  });
}
