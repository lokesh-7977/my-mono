"use client";

import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth/auth-context";
import { getPackageCreationContexts } from "./package.api";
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
