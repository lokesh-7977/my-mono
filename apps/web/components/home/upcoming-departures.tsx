import { CarouselSection } from "@/components/shared/carousel-section";
import { PackageCardSkeleton } from "@/components/shared/package-card-skeleton";
import { FeaturedPackages } from "@/components/trek/trek-details/featured-packages";
import { getUpcomingDepartures } from "@/api/package/package.api";
import { toUpcomingDepartureCards } from "@/lib/upcoming-departure-cards";

const TITLE = "Popular Upcoming Departures";

/** Homepage carousel of open departures, soonest first. */
export async function UpcomingDepartures() {
  const cards = toUpcomingDepartureCards(await getUpcomingDepartures(8));
  if (!cards.length) return null;
  return <FeaturedPackages title={TITLE} packages={cards} />;
}

/** Suspense fallback for UpcomingDepartures. */
export function UpcomingDeparturesSkeleton() {
  return (
    <CarouselSection title={TITLE} showViewAll={false}>
      {Array.from({ length: 5 }, (_, index) => (
        <PackageCardSkeleton key={index} className="w-73.75 shrink-0" />
      ))}
    </CarouselSection>
  );
}
