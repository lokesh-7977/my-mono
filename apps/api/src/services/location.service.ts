import {
  searchLocations,
  findLocationByIdRepo,
  getLocationChildren,
  findLocationBySlug,
  findLocationsByParentId,
  findActiveTreksByLocationIds,
  updateLocationContent,
} from "../repositories/location.repository.js";
import type { Location } from "@mono/database";
import { CustomError } from "../utils/custom-error.js";
import type {
  LocationByIdResponse,
  LocationHierarchyItem,
  LocationChildResponse,
  LocationAncestor,
  NearbyLocation,
  LocationPageResponse,
  UpdateLocationContentInput,
  LocationContext,
} from "../types/location.js";



export const searchLocationsService = async (
  search: string,
): Promise<Location[]> => {
  const locations =
    await searchLocations(search, 10);

  return locations;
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

export const getLocationChildrenService = async (
  locationId: string,
): Promise<LocationChildResponse[]> => {
  const location =
    await findLocationByIdRepo(locationId);

  if (!location) {
    throw new CustomError(
      "Location not found",
      404,
    );
  }

  const children =
    await getLocationChildren(
      locationId,
    );

  return children;
};

// --- Location pages (apps/docs/checklists/location) -------------------------

const MAX_ANCESTOR_DEPTH = 10;
const NEARBY_LIMIT = 8;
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
): Promise<LocationAncestor[]> => {
  const chain: LocationAncestor[] = [];
  const seen = new Set<string>();
  let nextId = locationId ?? null;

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

/** Great-circle distance in kilometres. */
const distanceKm = (
  a: { latitude: number; longitude: number },
  b: { latitude: number; longitude: number },
): number => {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.latitude)) *
      Math.cos(toRad(b.latitude)) *
      Math.sin(dLon / 2) ** 2;

  return 6371 * 2 * Math.asin(Math.sqrt(h));
};

const rankCandidates = (
  origin: LocationNode,
  candidates: LocationNode[],
): LocationNode[] => {
  const byContentThenName = (a: LocationNode, b: LocationNode) =>
    Number(isLocationCurated(b)) - Number(isLocationCurated(a)) ||
    a.name.localeCompare(b.name);

  if (!hasCoordinates(origin)) {
    return [...candidates].sort(byContentThenName);
  }

  const located = candidates
    .filter(hasCoordinates)
    .sort((a, b) => distanceKm(origin, a) - distanceKm(origin, b));
  const unlocated = candidates
    .filter((c) => !hasCoordinates(c))
    .sort(byContentThenName);

  return [...located, ...unlocated];
};

/**
 * Other logged locations near this one: siblings under the same parent first
 * (by distance when coordinates exist), then the parent's siblings.
 * nearby-places-dynamic-lookup-checklist.md §3a.
 */
export const findNearbyLocations = async (
  location: LocationNode,
  limit: number = NEARBY_LIMIT,
): Promise<NearbyLocation[]> => {
  if (!location.parentId || limit <= 0) {
    return [];
  }

  const parent = (await findLocationByIdRepo(location.parentId)) as LocationNode | null;

  const toCard = (node: LocationNode, parentName: string | null): NearbyLocation => ({
    id: node.id,
    name: node.name,
    slug: node.slug ?? null,
    type: node.type,
    heroImageUrl: node.heroImageUrl ?? null,
    parentName,
  });

  const siblings = (
    (await findLocationsByParentId(location.parentId)) as LocationNode[]
  ).filter((node) => node.id !== location.id);

  const result = rankCandidates(location, siblings)
    .slice(0, limit)
    .map((node) => toCard(node, parent?.name ?? null));

  if (result.length < limit && parent?.parentId) {
    const grandparent = (await findLocationByIdRepo(parent.parentId)) as LocationNode | null;
    const parentSiblings = (
      (await findLocationsByParentId(parent.parentId)) as LocationNode[]
    ).filter((node) => node.id !== parent.id && node.id !== location.id);

    result.push(
      ...rankCandidates(parent, parentSiblings)
        .slice(0, limit - result.length)
        .map((node) => toCard(node, grandparent?.name ?? null)),
    );
  }

  return result;
};

export const getLocationPageService = async (
  slug: string,
): Promise<LocationPageResponse> => {
  const location = (await findLocationBySlug(slug)) as LocationNode | null;

  if (!location || !location.slug) {
    throw new CustomError("Location not found", 404);
  }

  const [ancestors, nearbyPlaces, children] = await Promise.all([
    resolveLocationAncestors(location.id),
    findNearbyLocations(location, NEARBY_LIMIT),
    findLocationsByParentId(location.id) as Promise<LocationNode[]>,
  ]);

  // "Popular treks" = treks linked to this location, its direct children, or
  // its nearby locations (location-page-checklist.md §3).
  const trekLocationIds = [
    ...new Set([
      location.id,
      ...children.map((child) => child.id),
      ...nearbyPlaces.map((place) => place.id),
    ]),
  ];

  const treks = await findActiveTreksByLocationIds(
    trekLocationIds,
    POPULAR_TREKS_LIMIT,
  );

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
    popularTreks: treks.map((trek) => ({
      id: trek.id,
      name: trek.name,
      slug: trek.slug,
      coverImageUrl: trek.coverImageUrl ?? null,
      difficulty: trek.difficulty ?? null,
      durationDays: trek.durationDays ?? null,
      locationName: trek.location?.name ?? null,
    })),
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

  return updateLocationContent(locationId, input);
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

  const [locationAncestors, nearbyLocations] = await Promise.all([
    resolveLocationAncestors(location.id),
    findNearbyLocations(location, NEARBY_LIMIT),
  ]);

  return { locationAncestors, nearbyLocations };
};
