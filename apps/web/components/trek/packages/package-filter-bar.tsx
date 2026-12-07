"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { ArrowUpDown, ChevronDown, X } from "lucide-react";
import { cn } from "@repo/ui/lib/utils";
import Dropdown from "@/components/shared/dropdown";
import {
  PACKAGE_FILTERS,
  SORT_OPTIONS,
  DEFAULT_SORT,
  activeFilters,
  activeSort,
  type FilterKey,
} from "./package-filters";

const PILL = "flex h-9 items-center gap-1.5 rounded-full border px-4 text-sm font-medium transition-colors";
const PILL_IDLE = "border-zinc-200 bg-white text-foreground hover:border-primary";
const PILL_ACTIVE = "border-primary bg-primary/10 text-primary";

/** Filter pills, sort and removable active-filter chips; state lives in the URL. */
export function PackageFilterBar() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const active = activeFilters(searchParams);
  const sort = activeSort(searchParams);

  /** Apply changes and go back to the first page of results. */
  const update = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams);
    for (const [key, value] of Object.entries(changes)) {
      if (value === null) next.delete(key);
      else next.set(key, value);
    }
    next.delete("page");
    const query = next.toString();
    startTransition(() => router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false }));
  };

  const clearAll = () =>
    update(Object.fromEntries(PACKAGE_FILTERS.map((filter) => [filter.key, null])) as Record<FilterKey, null>);

  return (
    <div className={cn("flex flex-col gap-3", isPending && "opacity-70")} aria-busy={isPending}>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={clearAll} className={cn(PILL, active.length === 0 ? "border-primary bg-primary text-white" : PILL_IDLE, "cursor-pointer")}>
          All
        </button>

        {PACKAGE_FILTERS.map((filter) => {
          const selected = active.find((entry) => entry.filter.key === filter.key)?.option;
          return (
            <Dropdown
              key={filter.key}
              options={filter.options.map(({ id, label }) => ({ id, label }))}
              value={selected?.id ?? ""}
              onValueChange={(id) => update({ [filter.key]: id === selected?.id ? null : id })}
              align="start"
            >
              <span className={cn(PILL, selected ? PILL_ACTIVE : PILL_IDLE)}>
                {selected?.label ?? filter.label}
                <ChevronDown className="size-4" />
              </span>
            </Dropdown>
          );
        })}

        <Dropdown
          options={SORT_OPTIONS.map(({ id, label }) => ({ id, label }))}
          value={sort}
          onValueChange={(id) => update({ sort: id === DEFAULT_SORT ? null : id })}
          align="end"
          classname="ml-auto"
        >
          <span className={cn(PILL, PILL_IDLE)}>
            <ArrowUpDown className="size-4" />
            {SORT_OPTIONS.find((option) => option.id === sort)?.label}
          </span>
        </Dropdown>
      </div>

      {active.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {active.map(({ filter, option }) => (
            <button
              key={filter.key}
              type="button"
              onClick={() => update({ [filter.key]: null })}
              aria-label={`Remove ${filter.label}: ${option.label}`}
              className="flex h-7 items-center gap-1 rounded-full border border-primary/40 bg-primary/5 px-3 text-xs font-medium text-primary cursor-pointer hover:bg-primary/10"
            >
              {option.label}
              <X className="size-3.5" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
