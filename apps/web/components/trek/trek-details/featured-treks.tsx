import { CarouselSection } from "@/components/shared/carousel-section";
import { TrekCard } from "@/components/shared/trek-card";
import { TrekCardSkeleton } from "@/components/shared/trek-card-skeleton";
import { getFeaturedTreks } from "@/api/trek/trek.api";
import { toTrekCard } from "@/lib/trek-card";

const TITLE = "Featured Treks";
const SUBTITLE = "Handpicked Treks for the Ultimate Experience";
const CARD_WIDTH = "shrink-0 snap-start w-[calc(50%-12px)] md:w-[calc(33.333%-16px)] lg:w-[calc(25%-18px)]";

/** Admin-picked treks; `excludeId` drops the trek the page is about. */
export async function FeaturedTreks({ excludeId }: { excludeId?: string } = {}) {
  const treks = (await getFeaturedTreks())
    .filter((trek) => trek.id !== excludeId)
    .map(toTrekCard);
  if (!treks.length) return null;

  return (
    <CarouselSection title={TITLE} subtitle={SUBTITLE}>
      {treks.map((trek) => (
        <TrekCard key={trek.id} {...trek} className={CARD_WIDTH} />
      ))}
    </CarouselSection>
  );
}

/** Suspense fallback for FeaturedTreks: same heading, shimmering cards. */
export function FeaturedTreksSkeleton() {
  return (
    <CarouselSection title={TITLE} subtitle={SUBTITLE} showViewAll={false}>
      {Array.from({ length: 4 }, (_, index) => (
        <TrekCardSkeleton key={index} className={CARD_WIDTH} />
      ))}
    </CarouselSection>
  );
}
