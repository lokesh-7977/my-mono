# Location lookup for forms — backend checklist

**Status:** Implemented (2026-12-10; the rest 2026-12-11, see the second Resolution).

**Audience:** Backend team.

**Scope:** location pickers in the admin portal (onboarding "Region / State" now; district or town pickers later) and how forms store a location. Sections 1–3 are needed for pickers beyond states; section 4 is a data task; section 5 is a proposal to discuss.

**Related:** [`../location/location-ancestor-chain-checklist.md`](../location/location-ancestor-chain-checklist.md) (breadcrumb chain), [`../../admin/admin-access-checklist.md`](../../admin/admin-access-checklist.md).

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

- [x] Make `search` optional (list without typing, sorted by name).
- [x] Add filters: `type` (one or more of `COUNTRY`, `STATE`, `DISTRICT`, `SUBDISTRICT`, `URBAN_LOCAL_BODY`) and `parentId` (direct children) or `withinId` (anywhere under a location; see section 5).
- [x] Add pagination: a cursor (`cursor`, `nextCursor`, `hasNextPage`) like the master trek lists, keeping `limit`.
- [x] Return a light shape for pickers: `{ id, name, type, parentId, slug }`, or a `fields=summary` option, instead of full rows.
- [x] Include the parent chain names for display, for example `parents: [{ id, name, type }]` (state and district), so a result can read "Kullu, Himachal Pradesh".

**Done when** `GET /api/location?type=DISTRICT&withinId=<himachal id>&search=ku` returns Kullu with its state name, paginated, without page content.

## 2. Children endpoint

- [x] Optional `type` filter and pagination for large levels (a state can have hundreds of towns). Not needed for `COUNTRY:IN` (36 states and union territories).

## 3. Store a location id, not free text

- [x] `PATCH /api/onboarding/profile`: accept `locationId` (a state, or a district or town) alongside or instead of `state`, `city`, `country`. Validate that it exists; derive the state, district and country names from it for display.
- [x] Return the stored location (and its chain) on the profile, so the form can show it again.

Until this ships, the admin sends the state **name** from `/location/COUNTRY:IN/children` as `state`.

## 4. Staging data

## 5. Proposal (to discuss): precomputed ancestor paths

Building a breadcrumb walks `parentId` one query per level (`resolveLocationAncestors` in `services/location.service.ts`), and "everything under a region" (all treks or vendors in a state) would need a walk down the tree. PostgreSQL solves this with `ltree` paths; the MongoDB equivalent is the "array of ancestors" pattern:

```js
{ _id: "ULB:manali", parentId: "DIST:kullu", ancestorIds: ["COUNTRY:IN", "STATE:HP", "DIST:kullu"], depth: 3 }
```

Not urgent: breadcrumbs today cost 4–6 small queries on pages cached for 5 minutes. It becomes worthwhile with the first "within region" query.

## Resolution (backend, 2026-12-10)

- **§1-§2** `GET /api/location` and `/{id}/children` take optional `search`, `type` (comma-separated), `parentId` / `withinId`, `cursor` and `limit` (max 20), return `{ id, name, type, parentId, slug, parents }`, and page with `nextCursor` / `hasNextPage`.
- **§3** `PATCH /api/onboarding/profile` accepts `locationId` (400 if it doesn't exist) and fills `state`, `city` (the district or town itself) and `country` from its chain. Both `GET` and `PATCH` return `location: { id, name, type, chain }`, the chain running from the country down to the location. Team and vendor-profile locations are still a decision.
- **§4** Data task, not code: run `pnpm exec tsx prisma/location-seed.ts` in `packages/database` against staging to load every state from the LGD CSV.

## Resolution (backend, 2026-12-11)

The items that were left open are done:

- **§3 Location ids on other forms.** Vendor profile: `regionIds` on `PATCH /api/onboarding/vendor-profile/expertise` (see the onboarding checklist). Team: `POST /api/team` takes `locationId` (city, state and country are derived from its chain; 404 for an unknown id) instead of free text, like `PATCH /api/team/{teamId}`.
- **§4 Staging data.** `apps/api/src/scripts/seed-staging.ts` upserts all 36 states and union territories from the LGD CSV (`--with-districts` adds districts) and recomputes ancestry (commit `2c4a823`).
- **§5 Ancestor paths.** `Location.ancestorIds` (root down to the parent) and `depth`, indexed on `ancestorIds`; breadcrumbs read the chain in one query and descendant lookups (`withinId`, package location filters) use one indexed query, falling back to walking `parentId` for rows not backfilled (commit `f3928c3`). The LGD seed writes them; backfill existing rows with `pnpm --filter api backfill:location-ancestors`. No endpoint reparents a location today; one that does must recompute the moved location's and its descendants' `ancestorIds`.
