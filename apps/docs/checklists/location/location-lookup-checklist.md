# Location lookup for forms — backend checklist

**Status:** Open. Only what is left; the implemented part and its Resolution are in [`../done/location/location-lookup-checklist.md`](../done/location/location-lookup-checklist.md).

**Audience:** Backend team.

**Scope:** location pickers in the admin portal (onboarding "Region / State" now; district or town pickers later) and how forms store a location. Sections 1–3 are needed for pickers beyond states; section 4 is a data task; section 5 is a proposal to discuss.

**Related:** [`../done/location/location-ancestor-chain-checklist.md`](../done/location/location-ancestor-chain-checklist.md) (breadcrumb chain), [`../admin/admin-access-checklist.md`](../admin/admin-access-checklist.md).

---

## 3. Store a location id, not free text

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
