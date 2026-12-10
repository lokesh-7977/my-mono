"use client";

import { useQuery } from "@tanstack/react-query";
import { getLanguages } from "./language.api";
import { languageEndpoints } from "./language.endpoints";

/** Languages for pickers. Staff can add or deactivate them, so the cache refreshes after a few minutes. */
export function useLanguages() {
  return useQuery({ queryKey: [languageEndpoints.list.key], queryFn: getLanguages, staleTime: 5 * 60 * 1000 });
}
