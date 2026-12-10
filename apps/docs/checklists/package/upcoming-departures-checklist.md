# Popular Upcoming Departures — backend checklist

**Status:** Open. Only what is left; the implemented part and its Resolution are in [`../done/package/upcoming-departures-checklist.md`](../done/package/upcoming-departures-checklist.md).

**Audience:** Backend team.

**Scope:** `GET /api/package/upcoming-departures`, used by the homepage carousel "Popular Upcoming Departures".

**Related:** [`../done/master-trek/trek-packages-listing-checklist.md`](../done/master-trek/trek-packages-listing-checklist.md) — the per-trek listing already returns most of the card fields asked for here.

---

## 3. Proposed changes

- [ ] **2g:** product decision, section 5.

## 5. Open questions for backend and product

1. **What does "popular" mean?** Either keep "soonest first" and rename the section "Upcoming Departures", or rank by bookings within a window (for example, departures in the next 60 days, ordered by confirmed bookings, then date).
2. **Seats:** should departures that are almost full (for example, under 20% of seats left) rank higher or show an "Almost Full" tag? The package listing already computes that tag.
