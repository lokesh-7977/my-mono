"use client";

import { useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@repo/ui/components/breadcrumb";
import { Button } from "@repo/ui/components/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@repo/ui/components/select";
import { useMyActivities } from "@/api/package/package.services";
import type { ActivityState } from "@/api/package/package.types";
import { ListPager } from "@/components/shared/list-pager";
import StepLoading from "@/components/shared/step-loading";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { ActivityCard } from "./activity-card";
import { ACTIVITY_STATUS } from "./activity-status";

const PAGE_SIZE = 8;
const STATES = Object.keys(ACTIVITY_STATUS) as ActivityState[];

/** The vendor's packages in every status, drafts included. */
export function MyActivities() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<ActivityState | "ALL">("ALL");
  const [page, setPage] = useState(1);
  const searchText = useDebouncedValue(search.trim());
  const activities = useMyActivities({ search: searchText || undefined, state: status === "ALL" ? undefined : status, page, limit: PAGE_SIZE });

  const { items = [], pagination } = activities.data ?? {};
  const total = pagination?.total ?? 0;
  const filtered = searchText !== "" || status !== "ALL";

  return (
    <main className="mx-auto w-full max-w-310 px-6 py-8">
      <Breadcrumb className="mb-4">
        <BreadcrumbList>
          <BreadcrumbItem><BreadcrumbLink asChild><Link href="/">Dashboard</Link></BreadcrumbLink></BreadcrumbItem>
          <BreadcrumbSeparator>/</BreadcrumbSeparator>
          <BreadcrumbItem><BreadcrumbPage className="font-medium">My Activities</BreadcrumbPage></BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
      <h1 className="font-bricolage-grotesque text-3xl font-bold text-foreground">My Activities</h1>
      <p className="mb-6 text-sm text-foreground/60">Manage your trekking packages and view their status.</p>

      <section className="overflow-hidden rounded-2xl border border-zinc-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 p-4">
          <label className="flex h-11 w-full max-w-90 items-center gap-2 rounded-xl border border-border/60 bg-surface px-4 focus-within:border-primary focus-within:bg-white">
            <Search className="size-4 shrink-0 text-foreground/50" />
            <input
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              maxLength={150}
              placeholder="Search by package name…"
              aria-label="Search by package name"
              className="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-foreground/50"
            />
          </label>
          <Select
            value={status}
            onValueChange={(value) => {
              setStatus(value as ActivityState | "ALL");
              setPage(1);
            }}
          >
            <SelectTrigger aria-label="Filter by status" className="h-10! min-w-36 cursor-pointer rounded-full border border-border bg-white px-4 text-sm font-medium text-foreground">
              <span className="flex gap-1">Status: <SelectValue /></span>
            </SelectTrigger>
            <SelectContent position="popper">
              <SelectItem value="ALL">All</SelectItem>
              {STATES.map((value) => (
                <SelectItem key={value} value={value}>{ACTIVITY_STATUS[value].label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {activities.isPending ? (
          <StepLoading label="Loading your activities…" />
        ) : activities.isError ? (
          <div role="alert" className="flex flex-col items-center gap-4 px-4 py-16 text-center">
            <p className="text-sm text-danger-red">{activities.error.message}</p>
            <Button type="button" variant="outline" onClick={() => void activities.refetch()} disabled={activities.isFetching} className="h-10 px-4">Try again</Button>
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center gap-4 px-4 py-16 text-center">
            <p className="text-sm text-foreground/60">{filtered ? "No activities match your search or filter." : "You haven't created any packages yet."}</p>
            {!filtered && <Button asChild className="h-10 px-4"><Link href="/treks/new">Create your first trek</Link></Button>}
          </div>
        ) : (
          <div aria-busy={activities.isPlaceholderData} className="grid grid-cols-1 gap-4 p-4 transition-opacity aria-busy:opacity-60 xl:grid-cols-2">
            {items.map((activity) => <ActivityCard key={activity.id} activity={activity} />)}
          </div>
        )}

        <ListPager page={page} pageSize={PAGE_SIZE} shown={items.length} total={total} onPageChange={setPage} disabled={activities.isPlaceholderData} />
      </section>
    </main>
  );
}
