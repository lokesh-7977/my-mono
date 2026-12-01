import { LocationType } from "@mono/database";

export type LocationHierarchyItem = {
  id: string;
  name: string;
  type: LocationType;
};

export type LocationByIdResponse = {
  id: string;
  name: string;
  type: LocationType;
  sourceCode: string;
  localBodyType: string | null;
  parentId: string | null;

  breadcrumb: LocationHierarchyItem[];
};


export type LocationChildResponse = {
  id: string;
  name: string;
  type: LocationType;
  sourceCode: string;
  localBodyType: string | null;
  parentId: string | null;
};

// --- Location pages (apps/docs/checklists/location) -------------------------

export type LocationAncestor = {
  id: string;
  name: string;
  type: LocationType;
  slug: string | null;
};

export type NearbyLocation = {
  id: string;
  name: string;
  slug: string | null;
  type: LocationType;
  heroImageUrl: string | null;
  parentName: string | null;
};

export type LocationHighlightItem = { title: string; description: string };

export type LocationGeneralInfoItem = {
  label: string;
  title: string;
  description: string;
};

export type LocationPopularTrek = {
  id: string;
  name: string;
  slug: string;
  coverImageUrl: string | null;
  difficulty: string | null;
  durationDays: number | null;
  locationName: string | null;
};

export type LocationPageResponse = {
  id: string;
  slug: string;
  name: string;
  type: LocationType;
  isCurated: boolean;
  tagline: string | null;
  heroImageUrl: string | null;
  overview: string | null;
  backdropTitle: string | null;
  backdrop: string | null;
  highlights: LocationHighlightItem[];
  generalInfo: LocationGeneralInfoItem[];
  latitude: number | null;
  longitude: number | null;
  ancestors: LocationAncestor[];
  nearbyPlaces: NearbyLocation[];
  popularTreks: LocationPopularTrek[];
  experiences: never[];
};

export type UpdateLocationContentInput = {
  slug?: string;
  tagline?: string | null;
  heroImageUrl?: string | null;
  overview?: string | null;
  backdropTitle?: string | null;
  backdrop?: string | null;
  highlights?: LocationHighlightItem[];
  generalInfo?: LocationGeneralInfoItem[];
  latitude?: number | null;
  longitude?: number | null;
};


/** Rides along on trek and package detail responses. */
export type LocationContext = {
  locationAncestors: LocationAncestor[];
  nearbyLocations: NearbyLocation[];
};
