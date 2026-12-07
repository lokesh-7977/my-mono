import { cache } from "react";
import { getPackagesForTrek } from "@/api/package/package.api";

export const PAGE_SIZE = 20;
/** "Load more" re-fetches pages 1..n; cap n so a hand-edited URL can't fan out. */
export const MAX_PAGES = 10;

/**
 * Pages 1..pages of a trek's package listing, merged. Wrapped in cache() so the
 * header count and the results grid share one set of requests per render.
 * `listingQuery` is the serialized API query (filters + sort, no page).
 */
export const loadPackageListing = cache(async (trekId: string, listingQuery: string, pages: number) => {
  const params = Object.fromEntries(new URLSearchParams(listingQuery));
  const results = await Promise.all(
    Array.from({ length: pages }, (_, index) =>
      getPackagesForTrek(trekId, { ...params, page: String(index + 1), limit: String(PAGE_SIZE) }),
    ),
  );
  const last = results[results.length - 1]!;
  return {
    packages: results.flatMap((result) => result.packages),
    total: last.total,
    hasNextPage: last.hasNextPage && pages < MAX_PAGES,
  };
});
