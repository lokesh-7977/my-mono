import { CarouselSection } from "@/components/shared/carousel-section";
import { TrekCard } from "@/components/shared/trek-card";
import { getFeaturedTreks } from "@/api/trek/trek.api";
import { toTrekCard } from "@/lib/trek-card";

export async function FeaturedTreks() {
  const treks = (await getFeaturedTreks()).map(toTrekCard);
  if (!treks.length) return null;
  return (
    <CarouselSection title="Featured Treks" subtitle="Handpicked Treks for the Ultimate Experience">
      {treks.map((trek) => (
        <TrekCard
          key={trek.id}
          {...trek}
          className="shrink-0 snap-start w-[calc(50%-12px)] md:w-[calc(33.333%-16px)] lg:w-[calc(25%-18px)]"
        />
      ))}
    </CarouselSection>
  );
}
