# Master trek routes: single-day support and day details — backend checklist

**Status:** Open (2026-12-11).

**Audience:** Backend team.

**Scope:** single-day routes (§1–§2) and the route days' details (§3). Staff's master trek route editor in the admin will look the same as the vendor's package itinerary editor: a **Multi Day / Single Day** switch, days for multi-day routes and **timed stops** for single-day ones. The master trek API stores days only, so single-day routes can't be created. This is the master trek side of [`../package/package-create-checklist.md`](../package/package-create-checklist.md) §4; both should use the same model.

**Related:** [`../../context/package/package-creation.md`](../../context/package/package-creation.md) §3 (routes are templates for packages).

---

## 1. Today

- `POST /api/master-trek` and `PATCH /api/master-trek/{id}` (admin) take `routes[]`, each with `itineraryDays[]` keyed by `dayNumber` (`apps/api/src/validators/master-trek.validator.ts`).
- `TrekRoute` has no single/multi-day flag, and `TrekItineraryDay` has `dayNumber` (unique per route) but no time of day.
- `MasterTrek.durationDays` is the only duration; a 6-hour trek can only say "1 day".

## 2. What is needed

- [ ] **Route type:** `TrekRoute.itineraryType: MULTI_DAY | SINGLE_DAY` (default `MULTI_DAY` for existing routes), accepted on master trek create/update and returned wherever routes are (`GET /api/master-trek/{id}`, `GET /api/package/{id}/routes`, `GET /api/package/{id}/itinerary/{routeId}`).
- [ ] **Timed stops for single-day routes:** an order and a time of day instead of a day number, e.g. `sequence Int` + `time String` ("06:00") on `TrekItineraryDay`, with `dayNumber` required only for multi-day routes. Validation follows the route's type.
- [ ] **Duration in hours:** `MasterTrek.durationHours Int?` (or per route) for single-day treks, alongside `durationDays`. Lists, filters and cards show "6 hours" for single-day treks (filters by days count them as 1 day).
- [ ] **Same model as packages:** packages copy a route's stops into their own itinerary (package checklist §4), so the stop fields must match exactly; a single-day route's template must load into a single-day package itinerary unchanged.
- [ ] **The route type is a default for packages, not a rule:** a vendor can build a single-day package on a multi-day route or the reverse (package checklist §4). Don't reject a package itinerary whose type differs from its route's.
- [ ] Backfill: existing routes become `MULTI_DAY`; existing days keep their `dayNumber`.

## 3. Route day details are empty

A route's days are the template a vendor starts from, so each field staff fill saves every vendor typing it. The route day schema already has every field the editors show (`title`, `description`, `startLocation`, `endLocation`, `distanceKm`, `duration`, `altitude`, `imageUrls`), but **none of the 58 route days in the database (2026-12-11) has a start, end, duration, distance or altitude**; 57 have a photo. Vendors get only titles, descriptions and photos, and have to type the rest for every day.

- [ ] Fill `startLocation`, `endLocation`, `distanceKm`, `duration` and `altitude` (metres) for the existing route days (seed or a one-off script for staging; staff for production).
- [ ] Decide which of them staff must fill when creating a route. Package days require distance and altitude today (package checklist §6), so a template without them always leaves the vendor work to do.
- [ ] Keep `duration` in one format the admin can read back, e.g. hours as a number ("5" or "5.5", shown as "5 hours"), or store `durationHours Float?` instead of free text ("5 - 6 hours" can't be prefilled into a number field).
- [ ] Single-day routes: each stop's time (§2).

**Done when** staff can create a single-day route with timed stops (06:00 start, 09:30 summit…) on a master trek, the trek shows its duration in hours, and a vendor choosing that route starts a single-day itinerary prefilled with the stops; and a vendor picking any route gets every day prefilled with its start, end, distance, duration and altitude.
