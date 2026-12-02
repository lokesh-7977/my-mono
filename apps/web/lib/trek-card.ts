import type { PublicTrekCard } from "@/api/trek/trek.types";
export function toTrekCard(trek: PublicTrekCard) {
 return { id: trek.id, slug: trek.slug, title: trek.name, image: trek.coverImageUrl ?? "/trek-category-bg.png", location: trek.locationName ?? "", durationDays: trek.durationDays, distanceKm: trek.distanceKm, maxAltitudeFt: trek.maxAltitudeFt, rating: trek.rating, price: trek.startingPrice };
}
