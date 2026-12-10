"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";

/**
 * Options that come from the server a page at a time (e.g. an infinite query).
 * Passing this to FormCombobox or FormMultiSelect turns off their in-memory filtering.
 */
export interface RemoteOptions {
  /** Called as the vendor types; debounce it in the caller. */
  onSearchChange: (search: string) => void;
  hasMore?: boolean;
  onLoadMore?: () => void;
  /** A page beyond the first is loading. */
  loadingMore?: boolean;
}

/** Search text for a dropdown's search box, sent to remote.onSearchChange when given. Cleared when the dropdown closes. */
export function useDropdownSearch(remote: RemoteOptions | undefined) {
  const [search, setSearch] = useState("");
  const changeSearch = (next: string) => {
    setSearch(next);
    remote?.onSearchChange(next);
  };
  /** Call on close, so each opening starts from the full list. */
  const resetSearch = () => {
    if (search) changeSearch("");
  };
  return { search, changeSearch, resetSearch };
}

/**
 * Placed after the last option: loads the next page when it scrolls into view.
 * Renders nothing when there are no more pages.
 */
export function LoadMoreRow({ remote, optionCount }: { remote: RemoteOptions | undefined; optionCount: number }) {
  // A callback ref (state), because a popover mounts its content after the parent's effects run.
  const [node, setNode] = useState<HTMLDivElement | null>(null);
  const { hasMore, loadingMore, onLoadMore } = remote ?? {};
  useEffect(() => {
    if (!node || !hasMore || loadingMore || !onLoadMore) return;
    // Re-created after each page, so a row that is still visible loads the next one too.
    const observer = new IntersectionObserver(([entry]) => entry?.isIntersecting && onLoadMore());
    observer.observe(node);
    return () => observer.disconnect();
  }, [node, hasMore, loadingMore, onLoadMore, optionCount]);

  if (!hasMore) return null;
  return (
    <div ref={setNode} className="flex h-11 items-center justify-center text-zinc-400" aria-hidden>
      {loadingMore && <Loader2 className="size-4 animate-spin" />}
    </div>
  );
}
