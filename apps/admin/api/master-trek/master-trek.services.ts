"use client";

import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth/auth-context";
import { getAdminActiveMasterTreks, getVendorMasterTreks } from "./master-trek.api";
import { masterTrekEndpoints } from "./master-trek.endpoints";

/**
 * Active master treks to build a package on, searched on the server and loaded a page at a time
 * (fetchNextPage as the list scrolls). Admins read the staff list, vendors the vendor list.
 */
export function useSelectableMasterTreks(search = "", asAdmin = false) {
  const { getAccessToken } = useAuth();
  return useInfiniteQuery({
    queryKey: [asAdmin ? masterTrekEndpoints.adminList.key : masterTrekEndpoints.vendorList.key, search],
    queryFn: async ({ pageParam }) =>
      (asAdmin ? getAdminActiveMasterTreks : getVendorMasterTreks)({ search, cursor: pageParam }, await getAccessToken()),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => (page.hasNextPage ? page.nextCursor : undefined),
    select: (data) => ({
      treks: data.pages.flatMap((page) => page.treks),
      counts: data.pages[0]?.counts ?? { active: 0, inactive: 0 },
    }),
    // Keep showing the last results while a new search loads.
    placeholderData: keepPreviousData,
  });
}
