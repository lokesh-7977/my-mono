import { Button } from "@repo/ui/components/button";

interface ListPagerProps {
  page: number;
  pageSize: number;
  /** Rows on this page. */
  shown: number;
  total: number;
  onPageChange: (page: number) => void;
  disabled?: boolean;
}

/** The foot of a paged list: what is shown, and Previous / Next. Hidden when the list is empty. */
export function ListPager({ page, pageSize, shown, total, onPageChange, disabled }: ListPagerProps) {
  if (shown === 0) return null;
  const first = (page - 1) * pageSize + 1;
  return (
    <nav aria-label="Pages" className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 bg-surface px-4 py-3">
      <p className="text-sm text-foreground/60">
        Showing <b className="text-foreground">{first}</b> to <b className="text-foreground">{first + shown - 1}</b> of <b className="text-foreground">{total}</b> results
      </p>
      <div className="flex gap-2">
        <Button type="button" variant="outline" onClick={() => onPageChange(page - 1)} disabled={disabled || page === 1} className="h-9 px-4">Previous</Button>
        <Button type="button" variant="outline" onClick={() => onPageChange(page + 1)} disabled={disabled || page * pageSize >= total} className="h-9 px-4">Next</Button>
      </div>
    </nav>
  );
}
