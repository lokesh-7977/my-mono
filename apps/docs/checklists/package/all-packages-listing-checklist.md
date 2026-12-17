# All packages page (filters, search, pagination) — backend checklist

**Status:** Open. Left: the child-friendly filter and badge (§2, after [`package-create-checklist.md`](./package-create-checklist.md) §13) and Eco Rating (§1); the rest shipped on 2026-12-11 (see [`../done/package/all-packages-listing-checklist.md`](../done/package/all-packages-listing-checklist.md)).

**Audience:** Backend team.

**Scope:** a public "All Packages" page in `apps/web`. Unlike the trek page's package list (`GET /api/package/master-trek/{masterTrekId}`), it lists published packages from **every** master trek, with search, filters, sort and "Load More". The homepage "View All" next to "Popular Upcoming Departures" links here.

**Related:** [`../done/master-trek/trek-packages-listing-checklist.md`](../done/master-trek/trek-packages-listing-checklist.md) (the per-trek list, whose card and filters this reuses), [`package-wishlist-checklist.md`](../done/package/package-wishlist-checklist.md) (the heart on each card), [`../done/location/location-lookup-checklist.md`](../done/location/location-lookup-checklist.md) §5 (ancestor paths, for filtering by state).

---

## 1. Eco Rating

- [ ] **No field exists.** `Package` has no eco or sustainability rating. Decide with product what it is (a staff-set score 1–5? derived from tags such as "Leave No Trace" or a cleanup drive?) and who sets it. Until then the web app hides the Eco Rating filter.

## 2. Child-friendly treks

**Why.** Families can't tell which treks take children without opening each one. Vendors will set who can join and the child ages in the Pricing step ([`package-create-checklist.md`](./package-create-checklist.md) §13), so **that section comes first**.

A package is **child friendly** when its `participants` is `ADULTS_AND_CHILDREN` or `ALL_AGES`.

**Filter**

- [ ] `childFriendly=true` on `GET /api/package/public` and `GET /api/package/master-trek/{masterTrekId}`: only child-friendly packages. Works together with every other filter, the sort and "Load More". Without it, all packages as today.
- [ ] `childAge=7` (1 to 18), optional: only packages that take a child of that age. `ADULTS_AND_CHILDREN` matches when the age is from `minChildAge` to `maxChildAge`; `ALL_AGES` always matches. It implies `childFriendly=true`.
- [ ] `GET /api/package/filters` returns `childFriendlyCount`, so the page can hide the filter while no package qualifies.
- [ ] Filter in the database query, not after loading a page, or pages come back short and the total is wrong.

**Badge**

- [ ] A derived tag `{ key: "child-friendly", label: "Child Friendly", source: "derived" }`, built like `beginner-friendly` in `package-tags.service.ts`, on the cards and the package page. Never shown for `ADULTS_ONLY`.
- [ ] Decide its place among the tags: a card shows only a few, and this one matters more to a family than, say, the route's name.

**Done when** a trekker can tick "Child friendly", optionally give a child's age, and sees only treks that child can join, each with the badge.
