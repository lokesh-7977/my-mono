import type { UpcomingDeparture } from "@/api/package/package.types";
import type { PackageCardData } from "./trek-package-cards";

const DEFAULT_IMAGE = "/trek-category-bg.png";

/**
 * Cards for the homepage departures carousel, from GET /api/package/upcoming-departures
 * as is. The response has no master trek slug, so cards don't link yet; see
 * apps/docs/checklists/package/upcoming-departures-checklist.md.
 */
export function toUpcomingDepartureCards(departures: UpcomingDeparture[]): PackageCardData[] {
  return departures.map((departure) => ({
    id: departure.scheduleId,
    title: departure.title,
    image: departure.image ?? DEFAULT_IMAGE,
    durationDays: departure.durationDays ?? 0,
    price: departure.price,
    guideName: departure.trekLeader.name ?? undefined,
    guideAvatarUrl: departure.trekLeader.avatarUrl ?? undefined,
  }));
}
