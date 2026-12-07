import { DIFFICULTY_LABEL } from "@/lib/difficulty";
import type { TrekDifficulty } from "@/api/trek/trek.types";

/**
 * Filters for a trek's package listing. The URL keeps short, readable values
 * (?price=under-5000&difficulty=EASY); toListingParams() turns them into the
 * query of GET /api/package/master-trek/{id}. Shared by the server page and
 * the client filter bar so both read the URL the same way.
 */

export type FilterKey = "price" | "duration" | "difficulty" | "rating";

export interface FilterOption {
  id: string;
  label: string;
  params: Record<string, string>;
}

export interface FilterDefinition {
  key: FilterKey;
  label: string;
  options: FilterOption[];
}

const inr = (amount: number) => `₹${amount.toLocaleString("en-IN")}`;

export const PACKAGE_FILTERS: FilterDefinition[] = [
  {
    key: "price",
    label: "Price Range",
    options: [
      { id: "under-5000", label: `Under ${inr(5000)}`, params: { maxPrice: "5000" } },
      { id: "5000-10000", label: `${inr(5000)} - ${inr(10000)}`, params: { minPrice: "5000", maxPrice: "10000" } },
      { id: "10000-20000", label: `${inr(10000)} - ${inr(20000)}`, params: { minPrice: "10000", maxPrice: "20000" } },
      { id: "over-20000", label: `Over ${inr(20000)}`, params: { minPrice: "20000" } },
    ],
  },
  {
    key: "duration",
    label: "Duration",
    options: [
      { id: "1-2", label: "1-2 days", params: { minDuration: "1", maxDuration: "2" } },
      { id: "3-5", label: "3-5 days", params: { minDuration: "3", maxDuration: "5" } },
      { id: "6-plus", label: "6+ days", params: { minDuration: "6" } },
    ],
  },
  {
    key: "difficulty",
    label: "Difficulty",
    options: (Object.keys(DIFFICULTY_LABEL) as TrekDifficulty[]).map((level) => ({
      id: level,
      label: DIFFICULTY_LABEL[level],
      params: { difficulty: level },
    })),
  },
  {
    key: "rating",
    label: "Rating",
    options: [
      { id: "4", label: "4+ stars", params: { minRating: "4" } },
      { id: "4.5", label: "4.5+ stars", params: { minRating: "4.5" } },
    ],
  },
];

export const SORT_OPTIONS = [
  { id: "bookings_desc", label: "Most booked" },
  { id: "price_asc", label: "Price: low to high" },
  { id: "price_desc", label: "Price: high to low" },
  { id: "rating_desc", label: "Highest rated" },
  { id: "newest", label: "Newest" },
] as const;

export const DEFAULT_SORT = SORT_OPTIONS[0].id;

type SearchParams = Record<string, string | string[] | undefined> | URLSearchParams;

const read = (params: SearchParams, key: string): string | undefined => {
  if (params instanceof URLSearchParams) return params.get(key) ?? undefined;
  const value = params[key];
  return Array.isArray(value) ? value[0] : value;
};

/** The selected option of each filter, ignoring unknown values. */
export function activeFilters(params: SearchParams): { filter: FilterDefinition; option: FilterOption }[] {
  return PACKAGE_FILTERS.flatMap((filter) => {
    const option = filter.options.find((candidate) => candidate.id === read(params, filter.key));
    return option ? [{ filter, option }] : [];
  });
}

export function activeSort(params: SearchParams): string {
  const sort = read(params, "sort");
  return SORT_OPTIONS.some((option) => option.id === sort) ? sort! : DEFAULT_SORT;
}

/** API query for the listing endpoint. */
export function toListingParams(params: SearchParams): Record<string, string> {
  return Object.assign({ sort: activeSort(params) }, ...activeFilters(params).map(({ option }) => option.params));
}
