# Popular Upcoming Departures — backend checklist

**Status:** Open, waiting on bookings. Only what is left; the implemented part and its Resolution are in [`../done/package/upcoming-departures-checklist.md`](../done/package/upcoming-departures-checklist.md).

**Audience:** Backend team.

**Scope:** `GET /api/package/upcoming-departures`, used by the homepage carousel "Popular Upcoming Departures".

**Related:** [`../done/master-trek/trek-packages-listing-checklist.md`](../done/master-trek/trek-packages-listing-checklist.md) — the per-trek listing already returns most of the card fields asked for here.

---

## 3. Rank by bookings (2g)

**Decision (2026-12-18):** "Popular" means booked. The section keeps its name.

- [ ] Order the rows by confirmed bookings within a window (for example, departures in the next 60 days), then by date. Packages without bookings fill the rest, soonest first, so the carousel is never empty.
- [ ] Ship it once trekkers can book on the website. Until then, the current order (soonest first) is fine.
- Only the order changes: the response stays the same, and the website shows the rows in the order they come.

## 5. Open question

1. **Seats:** should departures that are almost full (for example, under 20% of seats left) rank higher or show an "Almost Full" tag? The package listing already computes that tag.
