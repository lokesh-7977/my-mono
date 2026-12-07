import Link from "next/link";
import { ArrowDown } from "lucide-react";
import { PackageCard } from "@/components/shared/package-card";
import { PackageCardSkeleton } from "@/components/shared/package-card-skeleton";
import { OutlineLink } from "@/components/shared/outline-link";
import { loadPackageListing } from "@/lib/trek-package-listing";
import { toListingPackageCards } from "@/lib/trek-package-cards";

const GRID = "mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-x-5 gap-y-8";

interface PackageResultsProps {
  trek: { id: string; slug: string; name: string; durationDays: number };
  listingQuery: string;
  pages: number;
  /** Href for the next page, keeping the current filters. */
  nextHref: string;
  hasFilters: boolean;
}

/** Package grid, empty state and Load More for a trek's listing. */
export async function PackageResults({ trek, listingQuery, pages, nextHref, hasFilters }: PackageResultsProps) {
  const listing = await loadPackageListing(trek.id, listingQuery, pages);
  const cards = toListingPackageCards(trek, listing.packages);

  if (cards.length === 0) {
    return (
      <div className="mt-12 flex flex-col items-center gap-4 rounded-2xl border border-dashed border-zinc-300 px-6 py-16 text-center">
        <p className="text-base font-semibold text-foreground">
          {hasFilters ? "No packages match these filters." : `No open packages for ${trek.name} yet.`}
        </p>
        {hasFilters && <OutlineLink href={`/trek/${trek.slug}/packages`}>Clear filters</OutlineLink>}
      </div>
    );
  }

  return (
    <>
      <div className={GRID}>
        {cards.map((card, index) => (
          <PackageCard key={card.id} {...card} priority={index < 5} className="w-full" />
        ))}
      </div>
      {listing.hasNextPage && (
        <div className="mt-10 flex justify-center">
          <Link
            href={nextHref}
            scroll={false}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-primary px-5 text-sm font-bold text-white transition-colors hover:bg-primary/90"
          >
            Load More
            <ArrowDown className="size-4" />
          </Link>
        </div>
      )}
    </>
  );
}

/** Suspense fallback for PackageResults. */
export function PackageResultsSkeleton() {
  return (
    <div className={GRID}>
      {Array.from({ length: 10 }, (_, index) => (
        <PackageCardSkeleton key={index} />
      ))}
    </div>
  );
}

/** "N packages" for the header, sharing PackageResults' cached fetch. */
export async function PackageCount({ trekId, listingQuery, pages }: { trekId: string; listingQuery: string; pages: number }) {
  const { total } = await loadPackageListing(trekId, listingQuery, pages);
  return (
    <span>
      {total} {total === 1 ? "package" : "packages"}
    </span>
  );
}
