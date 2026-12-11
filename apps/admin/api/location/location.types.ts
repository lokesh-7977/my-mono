export type LocationType = "COUNTRY" | "STATE" | "DISTRICT" | "SUBDISTRICT" | "URBAN_LOCAL_BODY";

/** One row of GET /api/location/{id}/children (direct children only, A–Z). */
export interface LocationChild {
  id: string;
  name: string;
  type: LocationType;
  parentId: string | null;
}

/** One row of GET /api/location (search): the place plus its parents, top level first. */
export interface LocationSearchResult extends LocationChild {
  parents: Array<{ id: string; name: string; type: LocationType; slug: string | null }>;
}

/** GET /api/location/{id}: the place and its breadcrumb, from itself up to the country. */
export interface LocationDetail {
  id: string;
  name: string;
  type: LocationType;
  parentId: string | null;
  breadcrumb: Array<{ id: string; name: string; type: LocationType }>;
}
