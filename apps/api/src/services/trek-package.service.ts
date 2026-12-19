import { findPickerParents } from "../repositories/location.repository.js";
import { findLocationAndDescendantIds } from "../repositories/package.repository.js";
import {
  findActiveTrekById,
  findTrekPackageRows,
  type TrekPackageRow,
} from "../repositories/trek-package.repository.js";
import { findWishlistIds, findWishlistPage } from "../repositories/wishlist.repository.js";
import type { TrekPackageCard, TrekPackageList, TrekPackagesQuery } from "../types/trek-package.js";
import { CustomError } from "../utils/custom-error.js";
import { cursorPage, type PagePosition } from "../utils/cursor-page.js";
import { getBookingCounts } from "./booking-stats.service.js";
import { startingFare } from "../utils/starting-price.js";
import { bookingEligibilityFor, type BookingEligibility } from "./team-booking-eligibility.service.js";
import {
  activeTagSlugs,
  CARD_TAG_CAP,
  mostPopularPackageIds,
  resolvePackageTags,
  tagFactsFor,
  type StoredTag,
} from "./package-tags.service.js";

const FEET_PER_METRE = 3.28084;

type LocationNode = NonNullable<TrekPackageRow["location"]>;

async function loadLocationNodes(rows: TrekPackageRow[]) {
  const nodes = new Map<string, LocationNode>();
  for (const { location } of rows) {
    if (location) nodes.set(location.id, location);
  }
  let level = [...nodes.values()];
  const requested = new Set(nodes.keys());
  while (level.length) {
    const ids = new Set<string>();
    for (const { parentId } of level) {
      if (parentId && !requested.has(parentId)) ids.add(parentId);
    }
    if (!ids.size) break;
    ids.forEach((id) => requested.add(id));
    level = await findPickerParents([...ids]);
    for (const parent of level) nodes.set(parent.id, parent);
  }
  return nodes;
}

function locationPath(location: TrekPackageRow["location"], nodes: Map<string, LocationNode>) {
  const path: LocationNode[] = [];
  const seen = new Set<string>();
  let current = location;
  while (current && !seen.has(current.id)) {
    path.push(current);
    seen.add(current.id);
    current = current.parentId ? nodes.get(current.parentId) ?? null : null;
  }
  return path;
}

const toCard = (row: TrekPackageRow, bookingCount: number, isMostPopular: boolean, path: LocationNode[]): Omit<TrekPackageCard, keyof BookingEligibility> => {
  const { startingPrice, currency } = startingFare(row.schedules);
  const reviewCount = row.reviews.length;
  const ratingSum = row.reviews.reduce((sum, review) => sum + review.rating, 0);
  const maxAltitude = row.masterTrek?.maxAltitude ?? null;
  const rating = reviewCount ? Math.round((ratingSum / reviewCount) * 10) / 10 : null;
  const tags = resolvePackageTags(
    tagFactsFor({ ...row, tags: row.tags as unknown as StoredTag[] }, {
      beginnerFriendly: row.masterTrek?.beginnerFriendly ?? false,
      nextDepartureSeats: row.schedules[0]?.availableSeats ?? null,
      rating,
      reviewCount,
      isMostPopular,
    }),
    new Date(),
    CARD_TAG_CAP,
  );

  return {
    id: row.id,
    slug: row.id,
    masterTrek: row.masterTrek ? { name: row.masterTrek.name, slug: row.masterTrek.slug } : null,
    location: row.location ? {
      name: row.location.name,
      state: path.find(({ type }) => type === "STATE")?.name ?? null,
    } : null,
    isWishlisted: false,
    title: row.title,
    image: row.galleryImages.find(Boolean) ?? row.masterTrek?.coverImageUrl ?? null,
    difficulty: row.difficulty ?? null,
    durationDays: row.durationDays ?? null,
    durationHours: row.durationHours ?? null,
    itineraryType: row.itineraryType,
    distanceKm: row.distanceKm ?? null,
    maxAltitudeFt: maxAltitude !== null ? Math.round(maxAltitude * FEET_PER_METRE) : null,
    startingPrice,
    currency,
    rating,
    reviewCount,
    bookingCount,
    nextDepartureDate: row.schedules[0]?.startDate ?? null,
    guide: {
      id: row.createdBy.id,
      name: row.createdBy.name ?? null,
      avatarUrl: row.createdBy.avatarUrl ?? null,
    },
    tags,
    ecoRating: row.ecoRating ?? null,
  };
};

const eligibilityFor = (rows: TrekPackageRow[]) =>
  bookingEligibilityFor(rows.map(({ id, teamId, masterTrek }) => ({ id, teamId, difficulty: masterTrek.difficulty })));

/** Missing values always sort last, whatever the direction. */
const compareNullable = (a: number | null, b: number | null, direction: 1 | -1) => {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return (a - b) * direction;
};

type Sortable = { card: ReturnType<typeof toCard>; row: TrekPackageRow; createdAt: Date };

const newestFirst = (a: Sortable, b: Sortable) => b.createdAt.getTime() - a.createdAt.getTime() || a.card.id.localeCompare(b.card.id);

const SORTERS: Record<TrekPackagesQuery["sort"], (a: Sortable, b: Sortable) => number> = {
  bookings_desc: (a, b) => b.card.bookingCount - a.card.bookingCount || newestFirst(a, b),
  price_asc: (a, b) => compareNullable(a.card.startingPrice, b.card.startingPrice, 1) || newestFirst(a, b),
  price_desc: (a, b) => compareNullable(a.card.startingPrice, b.card.startingPrice, -1) || newestFirst(a, b),
  rating_desc: (a, b) =>
    compareNullable(a.card.rating, b.card.rating, -1) ||
    b.card.reviewCount - a.card.reviewCount ||
    newestFirst(a, b),
  newest: newestFirst,
  departure_asc: (a, b) =>
    compareNullable(a.card.nextDepartureDate?.getTime() ?? null, b.card.nextDepartureDate?.getTime() ?? null, 1) ||
    newestFirst(a, b),
};

const departsInWindow = (row: TrekPackageRow, from?: Date, to?: Date) =>
  row.schedules.some(
    (schedule) =>
      (!from || schedule.startDate >= from) && (!to || schedule.startDate <= to),
  );

export const listTrekPackagesService = async (
  masterTrekId: string,
  query: TrekPackagesQuery,
  userId?: string,
): Promise<TrekPackageList> => {
  // Both at once: the listing matches the trek by id or slug itself.
  const [trek, list] = await Promise.all([
    findActiveTrekById(masterTrekId),
    listPublicPackages(query, userId, masterTrekId),
  ]);

  if (!trek) {
    throw new CustomError("Trek not found", 404);
  }

  return list;
};

export async function listPublicPackages(query: TrekPackagesQuery, userId?: string, trekIdOrSlug?: string): Promise<TrekPackageList> {
  const locationIds = query.locationId ? await findLocationAndDescendantIds(query.locationId) : undefined;
  const [rows, { byPackage }] = await Promise.all([
    findTrekPackageRows({
      ...(trekIdOrSlug
        ? { masterTrek: { OR: [{ id: trekIdOrSlug }, { slug: trekIdOrSlug }] } }
        : { masterTrekId: query.masterTrekId }),
      ...(query.childAge !== undefined ? { OR: [{ participants: "ALL_AGES" }, { participants: "ADULTS_AND_CHILDREN", minChildAge: { lte: query.childAge }, maxChildAge: { gte: query.childAge } }] } : query.childFriendly ? { participants: { in: ["ALL_AGES", "ADULTS_AND_CHILDREN"] } } : {}),
      ...(locationIds && { locationId: { in: locationIds } }),
      ...(query.difficulty?.length && { difficulty: { in: query.difficulty } }),
      ...((query.minDuration !== undefined || query.maxDuration !== undefined) && {
        durationDays: { gte: query.minDuration, lte: query.maxDuration },
      }),
    }),
    getBookingCounts(),
  ]);

  const popular = mostPopularPackageIds(byPackage);
  const nodes = await loadLocationNodes(rows);
  const search = query.search?.toLowerCase();

  const items: Sortable[] = rows
    .filter((row) => !query.difficulty?.length || (row.difficulty && query.difficulty.includes(row.difficulty)))
    .filter((row) => !(query.startDate || query.endDate) || departsInWindow(row, query.startDate, query.endDate))
    .filter((row) => !query.tag?.length || activeTagSlugs(row.tags as unknown as StoredTag[]).some((slug) => query.tag!.includes(slug)))
    .map((row) => ({ row, path: locationPath(row.location, nodes) }))
    .filter(({ row, path }) => !search || [
      row.title, row.masterTrek?.name, row.createdBy.name,
      ...path.map(({ name }) => name),
      ...((row.tags ?? []) as unknown as StoredTag[])
        .filter(({ isActive }) => isActive)
        .flatMap(({ slug, label }) => [slug, label]),
    ].some((value) => value?.toLowerCase().includes(search)))
    .map(({ row, path }) => ({
      card: toCard(row, byPackage.get(row.id) ?? 0, popular.has(row.id), path),
      row,
      createdAt: new Date(row.createdAt),
    }))
    .filter(({ card }) => {
      const price = card.startingPrice;
      const days = card.durationDays;

      if (query.minPrice !== undefined && (price === null || price < query.minPrice)) return false;
      if (query.maxPrice !== undefined && (price === null || price > query.maxPrice)) return false;
      if (query.minDuration !== undefined && (days === null || days < query.minDuration)) return false;
      if (query.maxDuration !== undefined && (days === null || days > query.maxDuration)) return false;
      if (query.minRating !== undefined && (card.rating === null || card.rating < query.minRating)) return false;
      if (query.minEcoRating !== undefined && (card.ecoRating === null || card.ecoRating < query.minEcoRating)) return false;
      return true;
    })
    .sort(SORTERS[query.sort]);

  const cursorIndex = query.cursor ? items.findIndex(({ card }) => card.id === query.cursor) : -1;
  const start = query.cursor
    ? (cursorIndex === -1 ? items.length : cursorIndex + 1)
    : (query.page - 1) * query.limit;
  const page = items.slice(start, start + query.limit);
  const [saved, eligibilities] = await Promise.all([
    findWishlistIds(userId, page.map(({ card }) => card.id)),
    eligibilityFor(page.map(({ row }) => row)),
  ]);
  const packages = page.map(({ card }) => ({ ...card, ...eligibilities.get(card.id)!, isWishlisted: saved.has(card.id) }));

  return {
    packages,
    total: items.length,
    page: query.page,
    limit: query.limit,
    nextCursor: start + query.limit < items.length ? packages[packages.length - 1]!.id : null,
    hasNextPage: start + query.limit < items.length,
  };
}

export async function listWishlistPackages(userId: string, limit: number, cursor?: PagePosition) {
  const page = cursorPage(await findWishlistPage(userId, limit, cursor), limit, ({ id, createdAt }) => ({
    id, key: createdAt.toISOString(),
  }));
  if (!page.items.length) return { ...page, items: [] };

  const [rows, { byPackage }] = await Promise.all([
    findTrekPackageRows({ id: { in: page.items.map(({ packageId }) => packageId) } }),
    getBookingCounts(),
  ]);
  const [nodes, eligibilities] = await Promise.all([loadLocationNodes(rows), eligibilityFor(rows)]);
  const popular = mostPopularPackageIds(byPackage);
  const cards = new Map(rows.map((row) => [
    row.id,
    { ...toCard(row, byPackage.get(row.id) ?? 0, popular.has(row.id), locationPath(row.location, nodes)), ...eligibilities.get(row.id)!, isWishlisted: true },
  ]));
  return {
    ...page,
    items: page.items.flatMap(({ packageId }) => cards.get(packageId) ?? []),
  };
}

export async function getPublicPackageFilters() {
  const rows = await findTrekPackageRows();
  const nodes = await loadLocationNodes(rows);
  const states = new Map<string, { id: string; name: string; count: number }>();
  const difficulties = new Set<string>();
  const tags = new Map<string, { slug: string; label: string }>();
  let minPrice = Infinity;
  let maxPrice = -Infinity;
  let minDuration = Infinity;
  let maxDuration = -Infinity;
  for (const row of rows) {
    const state = locationPath(row.location, nodes).find(({ type }) => type === "STATE");
    if (state) states.set(state.id, { id: state.id, name: state.name, count: (states.get(state.id)?.count ?? 0) + 1 });
    if (row.difficulty) difficulties.add(row.difficulty);
    if (row.durationDays !== null) {
      minDuration = Math.min(minDuration, row.durationDays);
      maxDuration = Math.max(maxDuration, row.durationDays);
    }
    const { startingPrice } = startingFare(row.schedules);
    if (startingPrice !== null) {
      minPrice = Math.min(minPrice, startingPrice);
      maxPrice = Math.max(maxPrice, startingPrice);
    }
    for (const { slug, label, isActive } of row.tags as unknown as StoredTag[]) {
      if (isActive) tags.set(slug, { slug, label });
    }
  }
  return {
    ecoRatedCount: rows.filter(({ ecoRating }) => ecoRating != null).length,
    childFriendlyCount: rows.filter(row => row.participants === "ADULTS_AND_CHILDREN" || row.participants === "ALL_AGES").length,
    states: [...states.values()].sort((a, b) => a.name.localeCompare(b.name)),
    difficulties: [...difficulties].sort(),
    tags: [...tags.values()].sort((a, b) => a.label.localeCompare(b.label)),
    priceRange: Number.isFinite(minPrice) ? { min: minPrice, max: maxPrice } : null,
    durationRange: Number.isFinite(minDuration) ? { min: minDuration, max: maxDuration } : null,
  };
}
