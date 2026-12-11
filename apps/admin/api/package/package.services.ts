"use client";

import { skipToken, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth/auth-context";
import { createPackage, getPackageCreationContexts, updatePackageBasics } from "./package.api";
import type { PackageDraft, UpdatePackageBasicsInput } from "./package.types";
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
