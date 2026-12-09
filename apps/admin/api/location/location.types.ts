export type LocationType = "COUNTRY" | "STATE" | "DISTRICT" | "SUBDISTRICT" | "URBAN_LOCAL_BODY";

/** One row of GET /api/location/{id}/children (direct children only, A–Z). */
export interface LocationChild {
  id: string;
  name: string;
  type: LocationType;
  parentId: string | null;
}
