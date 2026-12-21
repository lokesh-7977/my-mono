import { COVER_PURPOSES, resolveStaffMediaUrls } from "./staff-media.service.js";
import type { LocationSearch } from "../validators/location.validator.js";
import { findLocationAndDescendantIds } from "../repositories/package.repository.js";
import { cursorPage } from "../utils/cursor-page.js";
import {
  searchLocations,
  findPickerParents,
  findLocationByIdRepo,
  findLocationBySlug,
  findLocationsByParentId,
  findLocationsWithinRadius,
  updateLocationContent,
} from "../repositories/location.repository.js";
import { findTrekCardRowsByLocationIds } from "../repositories/trek-card.repository.js";
import { toTrekCard } from "./trek-card.service.js";
import type { Location } from "@mono/database";
import { CustomError } from "../utils/custom-error.js";
import { toGeoPoint } from "../utils/location-geo.js";
import { logger } from "../utils/logger.js";
import type {
  LocationByIdResponse,
  LocationHierarchyItem,
  LocationAncestor,
  NearbyLocation,
  LocationPageResponse,
  UpdateLocationContentInput,
  LocationContext,
} from "../types/location.js";



export const searchLocationsService = async (query: LocationSearch) => {
  const withinIds = query.withinId ? await findLocationAndDescendantIds(query.withinId) : undefined;
  const rows = await searchLocations(query, withinIds);
  const page = cursorPage(rows, query.limit, (row) => ({ key: row.name, id: row.id }));

  // Resolve shared ancestors together, one database read per level.
  const nodes = new Map(page.items.map((row) => [row.id, {
    id: row.id, name: row.name, slug: row.slug, type: row.type, parentId: row.parentId,
  }]));
  let level = page.items.map((row) => row.parentId);
  while (level.length) {
    const missing = [...new Set(level.filter((id): id is string => !!id && !nodes.has(id)))];
    if (!missing.length) break;
    const parents = await findPickerParents(missing);
    for (const parent of parents) nodes.set(parent.id, parent);
    level = parents.map((parent) => parent.parentId);
  }

  const items = page.items.map((row) => {
    const parents: LocationAncestor[] = [];
    const seen = new Set([row.id]);
    let parentId = row.parentId;
    while (parentId && !seen.has(parentId)) {
      seen.add(parentId);
      const parent = nodes.get(parentId);
      if (!parent) break;
      parents.push({ id: parent.id, name: parent.name, type: parent.type, slug: parent.slug });
      parentId = parent.parentId;
    }
    return { ...row, parents: parents.reverse() };
  });
  return { ...page, items };
};

export const getLocationByIdService = async (
  locationId: string,
): Promise<LocationByIdResponse> => {
  const location =
    await findLocationByIdRepo(locationId);

  if (!location) {
    throw new CustomError(
      "Location not found",
      404,
    );
  }

  const breadcrumb: LocationHierarchyItem[] = [];

  let current = location;

  while (current) {
    breadcrumb.push({
      id: current.id,
      name: current.name,
      type: current.type,
    });

    if (!current.parentId) {
      break;
    }

    const parent =
      await findLocationByIdRepo(
        current.parentId,
      );

    if (!parent) {
      break;
    }

    current = parent;
  }

  return {
    id: location.id,
    name: location.name,
    type: location.type,
    sourceCode: location.sourceCode,
    localBodyType:
      location.localBodyType,
    parentId: location.parentId,

    breadcrumb,
  };
};

export const getLocationChildrenService = async (locationId: string, query: LocationSearch) => {
  const location =
    await findLocationByIdRepo(locationId);

  if (!location) {
    throw new CustomError(
      "Location not found",
      404,
    );
  }

  return searchLocationsService({ ...query, parentId: locationId });
};

// --- Location pages (apps/docs/checklists/location) -------------------------

const MAX_ANCESTOR_DEPTH = 10;
const NEARBY_LIMIT = 8;
// Wide because logged locations are sparse: Kolkata must still show up for
// Darjeeling (~497 km). Results are closest first, so dense areas stay local.
const NEARBY_RADIUS_KM = 500;
const POPULAR_TREKS_LIMIT = 8;

type LocationNode = {
  id: string;
  name: string;
  type: Location["type"];
  parentId: string | null;
  slug?: string | null;
  tagline?: string | null;
  heroImageUrl?: string | null;
  overview?: string | null;
  backdropTitle?: string | null;
  backdrop?: string | null;
  highlights?: unknown[] | null;
  generalInfo?: unknown[] | null;
  latitude?: number | null;
  longitude?: number | null;
};

/**
 * Walks parentId up to the top level. Returns the chain from the top level
 * down to the location itself. Any depth is valid, including zero
 * (location-ancestor-chain-checklist.md §3, §5).
 */
export const resolveLocationAncestors = async (
  locationId: string | null | undefined,
  loaded?: LocationNode,
): Promise<LocationAncestor[]> => {
  const chain: LocationAncestor[] = [];
  const seen = new Set<string>();
  let nextId = locationId ?? null;

  // Backfilled rows carry their ancestors: one query for the whole chain
  // (location-lookup-checklist.md §5). Falls back to the walk below when the
  // row is not backfilled or an ancestor is missing.
  if (nextId) {
    const self = (loaded ?? await findLocationByIdRepo(nextId)) as (LocationNode & { ancestorIds?: string[]; depth?: number | null }) | null;

    if (!self) {
      return [];
    }

    const toAncestor = (node: { id: string; name: string; type: string; slug?: string | null }): LocationAncestor => ({
      id: node.id, name: node.name, type: node.type as LocationAncestor["type"], slug: node.slug ?? null,
    });

    if (self.depth != null && self.ancestorIds) {
      const ids = self.ancestorIds;
      const byId = new Map((ids.length ? await findPickerParents(ids) : []).map((node) => [node.id, node]));

      if (ids.every((id) => byId.has(id))) {
        return [...ids.map((id) => toAncestor(byId.get(id)!)), toAncestor(self)];
      }
    }
  }

  while (nextId && !seen.has(nextId) && chain.length < MAX_ANCESTOR_DEPTH) {
    seen.add(nextId);

    const node = (await findLocationByIdRepo(nextId)) as LocationNode | null;

    if (!node) {
      break;
    }

    chain.push({
      id: node.id,
      name: node.name,
      type: node.type,
      slug: node.slug ?? null,
    });

    nextId = node.parentId;
  }

  return chain.reverse();
};

export const isLocationCurated = (location: LocationNode): boolean =>
  Boolean(
    location.tagline ||
      location.heroImageUrl ||
      location.overview ||
      location.backdropTitle ||
      location.backdrop ||
      location.highlights?.length ||
      location.generalInfo?.length,
  );

const hasCoordinates = (
  location: LocationNode,
): location is LocationNode & { latitude: number; longitude: number } =>
  typeof location.latitude === "number" &&
  typeof location.longitude === "number";

const byContentThenName = (a: LocationNode, b: LocationNode) =>
  Number(isLocationCurated(b)) - Number(isLocationCurated(a)) ||
  a.name.localeCompare(b.name);

/**
 * Siblings under the same parent, then the parent's siblings. Used when
 * distance can't answer: coordinates are optional and most rows have none.
 */
const findHierarchyNeighbours = async (
  location: LocationNode,
  limit: number,
  accept: (node: LocationNode) => boolean,
): Promise<NearbyLocation[]> => {
  const result: NearbyLocation[] = [];
  let node: LocationNode | null = location;

  for (let level = 0; level < 2 && node?.parentId && result.length < limit; level++) {
    const current: LocationNode = node;
    const [parent, siblings] = (await Promise.all([
      findLocationByIdRepo(node.parentId),
      findLocationsByParentId(node.parentId),
    ])) as [LocationNode | null, LocationNode[]];

    result.push(
      ...siblings
        .filter((s) => s.id !== current.id && s.id !== location.id && accept(s))
        .sort(byContentThenName)
        .slice(0, limit - result.length)
        .map((s) => ({
          id: s.id,
          name: s.name,
          slug: s.slug ?? null,
          type: s.type,
          heroImageUrl: s.heroImageUrl ?? null,
          parentName: parent?.name ?? null,
        })),
    );

    node = parent;
  }

  return result;
};

/**
 * Other logged locations near this one: everything within NEARBY_RADIUS_KM,
 * closest first, regardless of hierarchy. Spare slots go to relatives whose
 * position is unknown. Without coordinates, or if the geo query fails, the
 * hierarchy alone decides. Pass the ancestor ids as excludeIds so a page does
 * not list the state it is in as a nearby place.
 * nearby-places-dynamic-lookup-checklist.md §3a.
 */
export const findNearbyLocations = async (
  location: LocationNode,
  limit: number = NEARBY_LIMIT,
  excludeIds: string[] = [],
): Promise<NearbyLocation[]> => {
  if (limit <= 0) {
    return [];
  }

  const excluded = [...new Set([location.id, ...excludeIds])];
  let byDistance: NearbyLocation[] | null = null;

  if (hasCoordinates(location)) {
    try {
      byDistance = await findLocationsWithinRadius({
        latitude: location.latitude,
        longitude: location.longitude,
        radiusKm: NEARBY_RADIUS_KM,
        excludeIds: excluded,
        limit,
      });
    } catch (err) {
      // Most likely the 2dsphere index is missing (db:post-push not run). Public pages should still render.
      logger.error(
        { err, locationId: location.id },
        "Nearby location geo query failed; using hierarchy",
      );
    }
  }

  const found = byDistance ?? [];

  if (found.length >= limit) {
    return found;
  }

  const taken = new Set([...excluded, ...found.map((place) => place.id)]);
  const relatives = await findHierarchyNeighbours(
    location,
    limit - found.length,
    // After a successful geo query, a relative with coordinates that was not
    // returned is known to be too far away.
    (node) => !taken.has(node.id) && (byDistance === null || !hasCoordinates(node)),
  );

  return [...found, ...relatives];
};

export const getLocationPageService = async (
  slug: string,
): Promise<LocationPageResponse> => {
  const location = (await findLocationBySlug(slug)) as LocationNode | null;

  if (!location || !location.slug) {
    throw new CustomError("Location not found", 404);
  }

  const ancestors = await resolveLocationAncestors(location.id);

  const [nearbyPlaces, children] = await Promise.all([
    findNearbyLocations(location, NEARBY_LIMIT, ancestors.map((a) => a.id)),
    findLocationsByParentId(location.id) as Promise<LocationNode[]>,
  ]);

  // "Popular treks" = treks linked to this location, its direct children, or
  // its nearby locations (location-page-checklist.md §3), in that order:
  // the location's own treks first, nearby ones by distance, newest within each.
  const trekLocationIds = [
    ...new Set([
      location.id,
      ...children.map((child) => child.id),
      ...nearbyPlaces.map((place) => place.id),
    ]),
  ];
  const childIds = new Set(children.map((child) => child.id));
  const rank = (locationId: string) =>
    locationId === location.id ? 0 : childIds.has(locationId) ? 1 : 2 + trekLocationIds.indexOf(locationId);

  const treks = (await findTrekCardRowsByLocationIds(trekLocationIds))
    .sort(
      (a, b) =>
        rank(a.locationId) - rank(b.locationId) ||
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    )
    .slice(0, POPULAR_TREKS_LIMIT)
    .map(toTrekCard);

  return {
    id: location.id,
    slug: location.slug,
    name: location.name,
    type: location.type,
    isCurated: isLocationCurated(location),
    tagline: location.tagline ?? null,
    heroImageUrl: location.heroImageUrl ?? null,
    overview: location.overview ?? null,
    backdropTitle: location.backdropTitle ?? null,
    backdrop: location.backdrop ?? null,
    highlights: (location.highlights ?? []) as LocationPageResponse["highlights"],
    generalInfo: (location.generalInfo ?? []) as LocationPageResponse["generalInfo"],
    latitude: location.latitude ?? null,
    longitude: location.longitude ?? null,
    ancestors,
    nearbyPlaces,
    treksNearby: treks,
    // Deprecated alias of treksNearby (frontend-integration-checklist.md §1).
    popularTreks: treks,
    experiences: [],
  };
};

export const updateLocationContentService = async (
  locationId: string,
  input: UpdateLocationContentInput,
) => {
  const location = await findLocationByIdRepo(locationId);

  if (!location) {
    throw new CustomError("Location not found", 404);
  }

  if (input.slug) {
    const owner = await findLocationBySlug(input.slug);

    if (owner && owner.id !== locationId) {
      throw new CustomError("Slug is already used by another location", 409);
    }
  }

  const movesPoint =
    input.latitude !== undefined || input.longitude !== undefined;

  const { heroImageMediaId, ...content } = input;

  return updateLocationContent(locationId, {
    ...content,
    ...(heroImageMediaId !== undefined && {
      heroImageUrl: (await resolveStaffMediaUrls([heroImageMediaId], COVER_PURPOSES))[0],
    }),
    // A partial update keeps the stored value of the other coordinate.
    ...(movesPoint && {
      geoPoint: toGeoPoint(
        input.latitude === undefined ? location.latitude : input.latitude,
        input.longitude === undefined ? location.longitude : input.longitude,
      ),
    }),
  });
};


/**
 * Ancestor chain + nearby locations for any record that has a locationId
 * (treks, packages, and later activities).
 */
export const getLocationContextService = async (
  locationId: string | null | undefined,
): Promise<LocationContext> => {
  if (!locationId) {
    return { locationAncestors: [], nearbyLocations: [] };
  }

  const location = (await findLocationByIdRepo(locationId)) as LocationNode | null;

  if (!location) {
    return { locationAncestors: [], nearbyLocations: [] };
  }

  const locationAncestors = await resolveLocationAncestors(location.id, location);
  const nearbyLocations = await findNearbyLocations(
    location,
    NEARBY_LIMIT,
    locationAncestors.map((ancestor) => ancestor.id),
  );

  return { locationAncestors, nearbyLocations };
};
