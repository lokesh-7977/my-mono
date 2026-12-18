import { CarouselSection } from "@/components/shared/carousel-section";
import { CardSkeletons } from "@/components/shared/card-skeleton";
import { FeaturedPackages } from "@/components/trek/trek-details/featured-packages";
import { getUpcomingDepartures } from "@/api/package/package.api";
import { toUpcomingDepartureCards } from "@/lib/upcoming-departure-cards";

const TITLE = "Popular Upcoming Departures";

/** Homepage carousel of packages at their next open departure, in the API's order (soonest first until it ranks by bookings). */
export async function UpcomingDepartures() {
  const cards = toUpcomingDepartureCards(await getUpcomingDepartures(8));
  if (!cards.length) return null;
  return <FeaturedPackages title={TITLE} packages={cards} />;
}

/** Suspense fallback for UpcomingDepartures. */
export function UpcomingDeparturesSkeleton() {
  return (
    <CarouselSection title={TITLE} showViewAll={false}>
      <CardSkeletons count={5} variant="package" className="w-73.75 shrink-0" />
    </CarouselSection>
  );
}
