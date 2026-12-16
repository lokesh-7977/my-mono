# Master trek routes: day details — backend checklist

**Status:** Open. Single-day routes (§1–§2) shipped on 2026-12-11 (see [`../done/master-trek/master-trek-routes-checklist.md`](../done/master-trek/master-trek-routes-checklist.md)); the route day details below are a data task and decisions.

**Audience:** Backend team.

**Scope:** the details of each route day, which prefill a vendor's package itinerary.

**Related:** [`../../context/package/package-creation.md`](../../context/package/package-creation.md) §3 (routes are templates for packages).

---

## 3. Route day details are empty

A route's days are the template a vendor starts from, so each field staff fill saves every vendor typing it. The route day schema already has every field the editors show (`title`, `description`, `startLocation`, `endLocation`, `distanceKm`, `duration`, `altitude`, `imageUrls`), but **none of the 58 route days in the database (checked 2026-12-11 and again 2026-12-16) has a start, end, duration, distance or altitude**; 57 have a photo. Vendors get only titles, descriptions and photos, and have to type the rest for every day.

- [ ] Fill `startLocation`, `endLocation`, `distanceKm`, `duration` and `altitude` (metres) for the existing route days (seed or a one-off script for staging; staff for production).
- [ ] Decide which of them staff must fill when creating a route. Package days require distance and altitude today (package checklist §6), so a template without them always leaves the vendor work to do.
- [ ] Keep `duration` in one format the admin can read back, e.g. hours as a number ("5" or "5.5", shown as "5 hours"), or store `durationHours Float?` instead of free text ("5 - 6 hours" can't be prefilled into a number field).

**Done when** a vendor picking any route gets every day prefilled with its start, end, distance, duration and altitude.
