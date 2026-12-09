# Location lookup for forms — backend checklist

**Status:** Open.

**Audience:** Backend team.

**Scope:** location pickers in the admin portal (onboarding "Region / State" now; district or town pickers later) and how forms store a location. Sections 1–3 are needed for pickers beyond states; section 4 is a data task; section 5 is a proposal to discuss.

**Related:** [`../done/location/location-ancestor-chain-checklist.md`](../done/location/location-ancestor-chain-checklist.md) (breadcrumb chain), [`../admin/admin-access-checklist.md`](../admin/admin-access-checklist.md).

---

## 0. Current situation

- `GET /api/location?search=&limit=` (`apps/api/src/routes/location.route.ts`, `SearchLocationQuerySchema` in `validators/location.validator.ts`, `searchLocations` in `repositories/location.repository.ts`):
  - `search` is required (min 1 character): nothing can be listed before the user types.
  - Matches the name at every level (country, state, district, town) with no way to filter by `type` or parent: "kullu" returns the district, and a state, district and town with similar names come back mixed.
  - Only `limit` (1–50): no page or cursor.
  - Returns full location rows, including page content (`highlights`, `overview`, `generalInfo`…), which is heavy for a dropdown.
  - Results carry no parent names, so a picker cannot show "Kullu, Himachal Pradesh".
- `GET /api/location/{id}/children` returns direct children only, A–Z, with a light shape, not paginated. The admin onboarding Region / State picker uses `/location/COUNTRY:IN/children`.
- `PATCH /api/onboarding/profile` stores `state`, `city` and `country` as free text, not linked to `Location`.

## 1. Location search for pickers

- [ ] Make `search` optional (list without typing, sorted by name).
- [ ] Add filters: `type` (one or more of `COUNTRY`, `STATE`, `DISTRICT`, `SUBDISTRICT`, `URBAN_LOCAL_BODY`) and `parentId` (direct children) or `withinId` (anywhere under a location; see section 5).
- [ ] Add pagination: a cursor (`cursor`, `nextCursor`, `hasNextPage`) like the master trek lists, keeping `limit`.
- [ ] Return a light shape for pickers: `{ id, name, type, parentId, slug }`, or a `fields=summary` option, instead of full rows.
- [ ] Include the parent chain names for display, for example `parents: [{ id, name, type }]` (state and district), so a result can read "Kullu, Himachal Pradesh".

**Done when** `GET /api/location?type=DISTRICT&withinId=<himachal id>&search=ku` returns Kullu with its state name, paginated, without page content.

## 2. Children endpoint

- [ ] Optional `type` filter and pagination for large levels (a state can have hundreds of towns). Not needed for `COUNTRY:IN` (36 states and union territories).

## 3. Store a location id, not free text

- [ ] `PATCH /api/onboarding/profile`: accept `locationId` (a state, or a district or town) alongside or instead of `state`, `city`, `country`. Validate that it exists; derive the state, district and country names from it for display.
- [ ] Return the stored location (and its chain) on the profile, so the form can show it again.
- [ ] Same decision for other forms that store a place (team, vendor profile), so vendors can later be filtered by region.

Until this ships, the admin sends the state **name** from `/location/COUNTRY:IN/children` as `state`.

## 4. Staging data

- [ ] Seed all 36 Indian states and union territories under `COUNTRY:IN` on staging. The curated reseed has only Himachal Pradesh and Uttarakhand, so the onboarding picker lists two regions.
- [ ] Optionally seed each state's districts, for testing district pickers.

## 5. Proposal (to discuss): precomputed ancestor paths

Building a breadcrumb walks `parentId` one query per level (`resolveLocationAncestors` in `services/location.service.ts`), and "everything under a region" (all treks or vendors in a state) would need a walk down the tree. PostgreSQL solves this with `ltree` paths; the MongoDB equivalent is the "array of ancestors" pattern:

```js
{ _id: "ULB:manali", parentId: "DIST:kullu", ancestorIds: ["COUNTRY:IN", "STATE:HP", "DIST:kullu"], depth: 3 }
```

- [ ] Add `ancestorIds String[]` (top-down) and `depth Int` to `Location`, with an index on `ancestorIds`.
- [ ] Backfill existing locations with a one-off script.
- [ ] Maintain on create (`parent.ancestorIds + parent.id`) and on reparent (recompute the moved location and everything with `ancestorIds: { has: movedId }`).
- [ ] Use it for breadcrumbs (one `findMany({ id: { in: ancestorIds } })`), `withinId` in section 1, and region filters on treks and vendors.
- [ ] Optional: store `ancestors: [{ id, name, slug, type }]` too, so breadcrumbs need no extra query (rename of a state then updates its descendants).

Not urgent: breadcrumbs today cost 4–6 small queries on pages cached for 5 minutes. It becomes worthwhile with the first "within region" query.
