# All packages page (filters, search, pagination) — backend checklist

**Status:** Open. Only Eco Rating is left; the rest shipped on 2026-12-11 (see [`../done/package/all-packages-listing-checklist.md`](../done/package/all-packages-listing-checklist.md)).

**Audience:** Backend team.

**Scope:** a public "All Packages" page in `apps/web`. Unlike the trek page's package list (`GET /api/package/master-trek/{masterTrekId}`), it lists published packages from **every** master trek, with search, filters, sort and "Load More". The homepage "View All" next to "Popular Upcoming Departures" links here.

**Related:** [`../done/master-trek/trek-packages-listing-checklist.md`](../done/master-trek/trek-packages-listing-checklist.md) (the per-trek list, whose card and filters this reuses), [`package-wishlist-checklist.md`](../done/package/package-wishlist-checklist.md) (the heart on each card), [`../done/location/location-lookup-checklist.md`](../done/location/location-lookup-checklist.md) §5 (ancestor paths, for filtering by state).

---

## 1. Eco Rating

- [ ] **No field exists.** `Package` has no eco or sustainability rating. Decide with product what it is (a staff-set score 1–5? derived from tags such as "Leave No Trace" or a cleanup drive?) and who sets it. Until then the web app hides the Eco Rating filter.
