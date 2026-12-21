import type { UpcomingDeparture } from "@/api/package/package.types";
import { adultPriceOf } from "./adult-price";
import type { PackageCardData } from "./trek-package-cards";

const DEFAULT_IMAGE = "/trek-category-bg.png";
const METRES_TO_FEET = 3.28084;

/** Cards for the homepage departures carousel, from GET /api/package/upcoming-departures, in the order it sends. */
export function toUpcomingDepartureCards(departures: UpcomingDeparture[]): PackageCardData[] {
  return departures.map((departure) => ({
    id: departure.packageId,
    href: `/trek/${departure.masterTrek.slug}/${departure.packageId}`,
    title: departure.title,
    image: departure.image ?? DEFAULT_IMAGE,
    durationDays: departure.durationDays ?? 0,
    distanceKm: departure.distanceKm ?? undefined,
    maxAltitudeFt: departure.maxAltitude != null ? Math.round(departure.maxAltitude * METRES_TO_FEET) : undefined,
    price: adultPriceOf(departure),
    rating: departure.rating ?? undefined,
    guideName: departure.trekLeader.name ?? undefined,
    guideAvatarUrl: departure.trekLeader.avatarUrl ?? undefined,
    masterTrekName: departure.masterTrek.name,
  }));
}
