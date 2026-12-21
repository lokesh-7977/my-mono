# Master trek routes: single-day support — backend checklist

**Status:** Implemented (2026-12-11): §2. The route day script and duration format shipped on 2026-12-19 (last section). The route day details (§3) are left in [`../../master-trek/master-trek-routes-checklist.md`](../../master-trek/master-trek-routes-checklist.md).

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

## Shipped by 2026-12-19 (moved from the open checklist on 2026-12-21)

### 3. Route day details are empty

- [x] Script (2026-12-19): `pnpm --filter api route-days --export=route-days.json` lists every route day with what it has; staff fill the file; `--import=route-days.json` checks it and shows the changes, `--apply` saves them.
- [x] Decided (backend default): none is forced, so a route can be saved before its details are known. The script reports what is missing. Was: decide which of them staff must fill when creating a route. Package days require distance and altitude today (package checklist §6), so a template without them always leaves the vendor work to do.
- [x] `duration` of a route day is one number of hours: send `5.5`, `"5.5"` or `"5.5 hours"`; it is stored and returned as `"5.5 hours"`, which the website shows and the portal reads back. A range is refused (400). Was: keep `duration` in one format the admin can read back, e.g. hours as a number ("5" or "5.5", shown as "5 hours"), or store `durationHours Float?` instead of free text ("5 - 6 hours" can't be prefilled into a number field).
