# Master trek routes: day details — backend checklist

**Status:** Open: only the real values are missing (a task for staff). Single-day routes (§1–§2) shipped on 2026-12-11 (see [`../done/master-trek/master-trek-routes-checklist.md`](../done/master-trek/master-trek-routes-checklist.md)); the route day details below are a data task and decisions.

**Audience:** Backend team.

**Scope:** the details of each route day, which prefill a vendor's package itinerary.

**Related:** [`../../context/package/package-creation.md`](../../context/package/package-creation.md) §3 (routes are templates for packages).

---

## 3. Route day details are empty

A route's days are the template a vendor starts from, so each field staff fill saves every vendor typing it. The route day schema already has every field the editors show (`title`, `description`, `startLocation`, `endLocation`, `distanceKm`, `duration`, `altitude`, `imageUrls`), but **none of the 58 route days in the database (checked 2026-12-11 and again 2026-12-16) has a start, end, duration, distance or altitude**; 57 have a photo. Vendors get only titles, descriptions and photos, and have to type the rest for every day.

- [x] Script (2026-12-19): `pnpm --filter api route-days --export=route-days.json` lists every route day with what it has; staff fill the file; `--import=route-days.json` checks it and shows the changes, `--apply` saves them.
- [ ] Fill `startLocation`, `endLocation`, `distanceKm`, `duration` and `altitude` (metres) for the existing route days (seed or a one-off script for staging; staff for production).
- [x] Decided (backend default): none is forced, so a route can be saved before its details are known. The script reports what is missing. Was: decide which of them staff must fill when creating a route. Package days require distance and altitude today (package checklist §6), so a template without them always leaves the vendor work to do.
- [x] `duration` of a route day is one number of hours: send `5.5`, `"5.5"` or `"5.5 hours"`; it is stored and returned as `"5.5 hours"`, which the website shows and the portal reads back. A range is refused (400). Was: keep `duration` in one format the admin can read back, e.g. hours as a number ("5" or "5.5", shown as "5 hours"), or store `durationHours Float?` instead of free text ("5 - 6 hours" can't be prefilled into a number field).

**Done when** a vendor picking any route gets every day prefilled with its start, end, distance, duration and altitude.
