# Master trek routes: single-day support and day details — backend checklist

**Status:** Open. Single-day routes (§1–§2) shipped on 2026-12-11 (see [`../done/master-trek/master-trek-routes-checklist.md`](../done/master-trek/master-trek-routes-checklist.md)); the route day details below are a data task and decisions.

**Audience:** Backend team.

**Scope:** single-day routes (§1–§2) and the route days' details (§3). Staff's master trek route editor in the admin will look the same as the vendor's package itinerary editor: a **Multi Day / Single Day** switch, days for multi-day routes and **timed stops** for single-day ones. The master trek API stores days only, so single-day routes can't be created. This is the master trek side of [`../package/package-create-checklist.md`](../package/package-create-checklist.md) §4; both should use the same model.

**Related:** [`../../context/package/package-creation.md`](../../context/package/package-creation.md) §3 (routes are templates for packages).

---

## 3. Route day details are empty

A route's days are the template a vendor starts from, so each field staff fill saves every vendor typing it. The route day schema already has every field the editors show (`title`, `description`, `startLocation`, `endLocation`, `distanceKm`, `duration`, `altitude`, `imageUrls`), but **none of the 58 route days in the database (2026-12-11) has a start, end, duration, distance or altitude**; 57 have a photo. Vendors get only titles, descriptions and photos, and have to type the rest for every day.

- [ ] Fill `startLocation`, `endLocation`, `distanceKm`, `duration` and `altitude` (metres) for the existing route days (seed or a one-off script for staging; staff for production).
- [ ] Decide which of them staff must fill when creating a route. Package days require distance and altitude today (package checklist §6), so a template without them always leaves the vendor work to do.
- [ ] Keep `duration` in one format the admin can read back, e.g. hours as a number ("5" or "5.5", shown as "5 hours"), or store `durationHours Float?` instead of free text ("5 - 6 hours" can't be prefilled into a number field).
- [x] Single-day routes: each stop's time (shipped, see done).

**Done when** staff can create a single-day route with timed stops (06:00 start, 09:30 summit…) on a master trek, the trek shows its duration in hours, and a vendor choosing that route starts a single-day itinerary prefilled with the stops; and a vendor picking any route gets every day prefilled with its start, end, distance, duration and altitude.
