# Master trek routes: single-day support — backend checklist

**Status:** Implemented (2026-12-11): §2. The route day details (§3) are left in [`../../master-trek/master-trek-routes-checklist.md`](../../master-trek/master-trek-routes-checklist.md).

**Audience:** Backend team.

---

- [x] **Route type.** `TrekRoute.itineraryType` (`MULTI_DAY` default | `SINGLE_DAY`) on master trek create/update `routes[]`, returned by `GET /api/master-trek/{id}` (and the other trek reads), `GET /api/package/{id}/routes` and `GET /api/package/{id}/itinerary/{routeId}`.
- [x] **Timed stops.** `time` ("HH:MM") on route days. For single-day routes `dayNumber` is the stop's order and every stop needs a time, in order (400 otherwise); multi-day days refuse a time. This keeps the unique (route, dayNumber) index.
- [x] **Duration in hours.** `MasterTrek.durationHours` (optional, up to 24) on create/update; trek cards return it. Single-day treks keep `durationDays` 1 for filters.
- [x] **Same model as packages.** Package itinerary items have the same fields (`dayNumber`, `time`), so a single-day route's stops load into a single-day package unchanged.
- [x] **The route type is a default.** A package may choose the other type; it is never rejected for differing.
- [x] **Backfill.** `pnpm --filter api db:post-push` sets `itineraryType` `MULTI_DAY` on existing routes and packages; existing days keep their `dayNumber`.

## Resolution (backend, 2026-12-11)

Needs `prisma db push`, then `db:post-push`.
