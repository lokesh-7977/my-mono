// Maps the location API (api/location) onto what the location page, the
// breadcrumb and the nearby-places carousel render. A location nobody has
// written content for yet is a normal state (isCurated: false), not an
// error: its empty fields get the placeholder copy below
// (apps/docs/checklists/done/location/location-page-checklist.md §2a).
import type { LocationAncestor, LocationPage, NearbyLocation } from "@/api/location/location.types";

export interface LocationGeneralInfo {
  label: string;
  title: string;
  description: string;
}

export interface LocationExperience {
  id: string;
  slug: string;
  title: string;
  location: string;
  image: string;
  startTime: string;
  durationDays: number;
  price: number;
  oldPrice?: number;
}

export interface LocationData {
  slug: string;
  name: string;
  tagline: string;
  heroImage: string;
  whatToKnow: string;
  backdropTitle: string;
  backdrop: string;
  highlights: { title: string; description: string }[];
  generalInfo: LocationGeneralInfo[];
  experiences: LocationExperience[];
}

export interface NearbyPlace {
  id: string;
  name: string;
  /** Region label shown under the name, e.g. the parent state. */
  location: string;
  slug: string;
  image: string;
  /** Locations have no rating source; the badge is hidden when this is missing. */
  rating?: number;
}

export interface LocationCrumb {
  label: string;
  href?: string;
}

/** Used when a location has no hero image of its own yet. */
export const DEFAULT_LOCATION_IMAGE =
  "https://images.scoutripper.com/treks/hampta-pass-trek/beauty-of-hampta-pass-trek.jpg";

function placeholderContent(name: string) {
  return {
    tagline: `Treks, hidden villages, travel guides, and unforgettable experiences across ${name}`,
    whatToKnow: `${name} is one of Scoutripper's trekking regions, known for its mountain landscapes and trekking routes. Detailed visitor information for this region is being added — check back soon for a full guide covering climate, culture, and things to see.`,
    backdropTitle: "Backdrop",
    backdrop: `A detailed history and backdrop for ${name} is coming soon.`,
    highlights: [
      {
        title: "Trekking Routes",
        description: `${name} is home to a range of trekking routes for different experience levels.`,
      },
    ],
    generalInfo: [
      { label: "01", title: "Climate & Clothing", description: "Pack according to the season and altitude of your specific trek." },
      { label: "02", title: "Safety", description: "Carry a first-aid kit, stay hydrated, and inform someone of your itinerary when trekking." },
      { label: "03", title: "Accommodation", description: "Options range from homestays to campsites, depending on the trek." },
      { label: "04", title: "Network", description: "Reception can be limited in remote areas; carry a reliable SIM where possible." },
    ],
  };
}

/** Real content where it exists, placeholder copy for whatever is still empty. */
export function toLocationData(page: LocationPage): LocationData {
  const fallback = placeholderContent(page.name);

  return {
    slug: page.slug,
    name: page.name,
    tagline: page.tagline ?? fallback.tagline,
    heroImage: page.heroImageUrl ?? DEFAULT_LOCATION_IMAGE,
    whatToKnow: page.overview ?? fallback.whatToKnow,
    backdropTitle: page.backdropTitle ?? fallback.backdropTitle,
    backdrop: page.backdrop ?? fallback.backdrop,
    highlights: page.highlights.length ? page.highlights : fallback.highlights,
    generalInfo: page.generalInfo.length ? page.generalInfo : fallback.generalInfo,
    experiences: [],
  };
}

/** One crumb per level; levels without a page (no slug) render as plain text. */
export function toLocationCrumbs(ancestors: LocationAncestor[] | undefined): LocationCrumb[] {
  return (ancestors ?? []).map((ancestor) =>
    ancestor.slug
      ? { label: ancestor.name, href: `/location/${ancestor.slug}` }
      : { label: ancestor.name },
  );
}

/** Nearby locations that have a page to link to, as carousel cards. */
export function toNearbyPlaces(nearby: NearbyLocation[] | undefined): NearbyPlace[] {
  return (nearby ?? []).flatMap((place) =>
    place.slug
      ? [
          {
            id: place.id,
            name: place.name,
            location: place.parentName ?? "",
            slug: place.slug,
            image: place.heroImageUrl ?? DEFAULT_LOCATION_IMAGE,
          },
        ]
      : [],
  );
}
