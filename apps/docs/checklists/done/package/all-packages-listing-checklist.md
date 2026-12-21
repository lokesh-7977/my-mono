# All packages page (filters, search, pagination) — backend checklist

**Status:** Implemented (2026-12-11; Eco Rating and child-friendly treks on 2026-12-19).

**Audience:** Backend team.

**Scope:** a public "All Packages" page in `apps/web`. Unlike the trek page's package list (`GET /api/package/master-trek/{masterTrekId}`), it lists published packages from **every** master trek, with search, filters, sort and "Load More". The homepage "View All" next to "Popular Upcoming Departures" links here.

**Related:** [`../master-trek/trek-packages-listing-checklist.md`](../master-trek/trek-packages-listing-checklist.md) (the per-trek list, whose card and filters this reuses), [`package-wishlist-checklist.md`](./package-wishlist-checklist.md) (the heart on each card), [`../location/location-lookup-checklist.md`](../location/location-lookup-checklist.md) §5 (ancestor paths, for filtering by state).

---

## 1. What the page needs

From the design:

- **Search box:** "Search by name, region, or specialty…".
- **Filters:** Location, Price Range, Duration, Difficulty, Eco Rating, and a "Filter" button for more. Active filters show as removable chips (e.g. "₹0 – ₹5,000", "Easy to Moderate").
- **Card:** photo, average rating, distance (km), duration (days), max altitude (ft), title, guide name and avatar, "Starts from ₹1,599 / trekker", and a wishlist heart.
- **Load More** at the bottom (append the next page).

## 2. What exists today

| Endpoint | Has | Missing for this page |
|---|---|---|
| `GET /api/package/search` | `search` (package title, trek name), `difficulty`, `startDate`/`endDate`, `minPrice`/`maxPrice`, `minDuration`/`maxDuration`, `page` | Card fields (distance, altitude, average rating, "starts from" price), `sort`, `minRating`, `tag`, location filter, a difficulty range |
| `GET /api/package/master-trek/{masterTrekId}` | The full card, `sort`, `minRating`, `tag`, the same filters | Only one master trek |

The two use different query schemas (`SearchPackagesQuerySchema`, `TrekPackagesQuerySchema`) and different card shapes, so the web app would need two card mappers for the same `PackageCard`.

## 3. Proposed API

- [x] **One listing for all packages, built on the per-trek one.** Either make `masterTrekId` an optional filter of the per-trek service and expose it as `GET /api/package/public`, or bring `/package/search` up to the same query and card. Both pages should get the **same card shape** and the **same filter names**. Keep `/package/search` working until the web app moves over.
- [x] Query (everything optional, combinable):

  | Param | Notes |
  |---|---|
  | `search` | Package title, master trek name, location name and guide name, case-insensitive. "Specialty" in the placeholder needs a decision (tags?) — see §5 |
  | `locationId` | A state (or district/town): packages whose location is it **or lies inside it**. Needs the ancestor walk or `ancestorIds` (location-lookup §5) |
  | `masterTrekId` | Optional, so the trek page can use the same endpoint |
  | `difficulty` | Allow several (`?difficulty=EASY&difficulty=MODERATE`), since the chip reads "Easy to Moderate" |
  | `minPrice` / `maxPrice` | Rupees, per trekker, against the lowest open departure price |
  | `minDuration` / `maxDuration` | Days |
  | `startDate` / `endDate` | Has a departure in the window |
  | `minRating` | As in the per-trek list |
  | `tag` | As in the per-trek list (repeatable) |
  | `ecoRating` | **Needs a field first** — see §4 |
  | `sort` | `bookings_desc` (default), `price_asc`, `price_desc`, `rating_desc`, `newest` |
  | `limit`, `cursor` | Max 20; `nextCursor` and `hasNextPage` in the envelope, like the location lists. If page numbers stay, also return `total` |
- [x] Card: same as the per-trek list (`id`, `slug`, `title`, `image`, `durationDays`, `distanceKm`, `maxAltitudeFt`, `rating`, `reviewCount`, `startingPrice`, `guide { name, avatarUrl }`, `nextDepartureDate`, `masterTrek { name, slug }`, `location { name, state }`), plus **`isWishlisted`** when the request is logged in (wishlist checklist §3).
- [x] Only `PUBLISHED` + `PUBLIC` packages. Decide whether packages with **no upcoming departure** are listed (shown without a price) or hidden — today `/package/search` lists them unless a date or price filter is set.
- [x] Indexes for the default listing and the common filters (`status, visibility`, `difficulty`, `durationDays`, `locationId`, `masterTrekId`).
- [x] **Filter options endpoint (optional but recommended):** `GET /api/package/filters` returns what the filter menus offer: the states that have packages (with counts), the price range (min and max starting price), the duration range, difficulties in use and tags. Without it the web app hard-codes ranges that drift from the data.

**Done when** the page can search "Triund", narrow to Himachal Pradesh, ₹0–₹5,000, Easy–Moderate, sort by price, and load more, with each card filled in from one response.

## 5. Open questions for backend and product

1. Is "Search by … specialty" a tag search (`camping`, `snow`), or a separate field?
2. Location filter: states only for now, or districts and towns too?
3. Packages without upcoming departures: list them (no price) or hide them?
4. Does the **Filter** button open more filters than the visible ones (for example dates, rating, tags)? If so, list them so the query covers them.
5. Pagination: cursor (like the location lists) or page numbers with `total` (like the per-trek list)? "Load More" works with either; one style across lists is simpler for the web app.

## 6. Frontend plan

- A new route in `apps/web` (for example `/packages`), server-rendered first page (SEO), filters and sort in the URL query so a filtered view can be shared.
- Reuses `components/shared/package-card.tsx`; the heart calls the wishlist API.
- "Load More" appends the next page; changing a filter starts again from the first page.
- The homepage "View All" (Popular Upcoming Departures) links here, sorted by soonest departure.

## Resolution (backend, 2026-12-11)

Implemented in `c0335dc` (`feat(api): add public package listing and wishlist`).

`GET /api/package/public` and `GET /api/package/master-trek/{masterTrekId}` share filters and cards. The public endpoint returns cards in `data` with `nextCursor`, `hasNextPage`, and `total` on the envelope. `GET /api/package/filters` supplies filter options. Use `sort=departure_asc` for the homepage link. `/api/package/search` retains its legacy envelope and card fields.

Search includes active tag names and slugs for specialty, and location names throughout the ancestor chain. Location filtering includes descendants of the selected node. Packages without upcoming departures appear with a null price unless a date or price filter is set. Package detail URLs still use the package ID, which is also returned as the card's `slug`. Eco Rating requires a product definition.

## Eco Rating (shipped 2026-12-19)

- [x] `Package.ecoRating`: a whole number 1 to 5 that **staff** set with `PATCH /api/admin/packages/{id}/eco-rating { ecoRating }` (`null` removes it). Returned on cards and the public package page.
- [x] `minEcoRating` filter on both listings; `ecoRatedCount` on `GET /api/package/filters`, so the page can hide the filter while nothing is rated.

## Child-friendly treks (shipped 2026-12-19)

- [x] `childFriendly=true` and `childAge=1..18` on both listings, filtered in the database query; `childFriendlyCount` on `GET /api/package/filters`. `childAge` implies `childFriendly`; `ALL_AGES` matches every age.
- [x] Derived tag `child-friendly`, never for `ADULTS_ONLY`. **Its place: right after Scoutripper's own tags**, before difficulty, route and duration, so it shows on cards that fit only a few.
- [x] A child price of 0 (children free) no longer makes a card say "from ₹0": the starting price is then the adult price.
