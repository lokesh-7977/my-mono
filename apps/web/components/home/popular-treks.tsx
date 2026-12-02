import { getPopularTreks } from "@/api/trek/trek.api";
import { toTrekCard } from "@/lib/trek-card";
import { CarouselSection } from "@/components/shared/carousel-section";
import { TrekCard } from "@/components/shared/trek-card";
export async function PopularTreks() {
 const treks = await getPopularTreks();
 if (!treks.length) return null;
 return <CarouselSection title="Popular Treks">{treks.map(trek => <TrekCard key={trek.id} {...toTrekCard(trek)} className="w-80 shrink-0" />)}</CarouselSection>;
}
