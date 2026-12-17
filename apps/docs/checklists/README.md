# Checklists

Backend handover checklists for the public pages, plus the frontend integration tracker.

- [`frontend-integration-checklist.md`](./frontend-integration-checklist.md) — what the web app and the vendor portal do with the API, page by page; and **shimmer loading states and page speed** (§9), with a case study of why Next.js pages wait.
- **Open** (waiting on backend or a decision), by area. Each keeps only what is left; the implemented part is under `done/`:
  - [`admin/admin-access-checklist.md`](./admin/admin-access-checklist.md) — production admin origin, shared login domain, the team logo's upload purpose, and an optional media cleanup. Media ids for every other image field shipped.
  - [`onboarding/onboarding-profile-checklist.md`](./onboarding/onboarding-profile-checklist.md) — **urgent: vendors' identity documents are public (§4)**; the certificate number (client decision). The rest shipped.
  - [`package/upcoming-departures-checklist.md`](./package/upcoming-departures-checklist.md) — the "popular" product decision (2g).
  - [`package/public-pages-speed-checklist.md`](./package/public-pages-speed-checklist.md) — **faster public pages (high priority)**: host the API in Mumbai next to the database, make fewer database trips one after another, and send a lighter trek response.
  - [`package/public-departures-checklist.md`](./package/public-departures-checklist.md) — a package's open departures in pages of six months, for the booking calendar's "Load more dates".
  - [`package/all-packages-listing-checklist.md`](./package/all-packages-listing-checklist.md) — a child-friendly filter and badge (§2, after package-create §13), and Eco Rating (needs a product definition). The listing itself is done.
  - [`master-trek/master-trek-routes-checklist.md`](./master-trek/master-trek-routes-checklist.md) — filling the route days' start, end, distance, duration and altitude (data task and decisions). Single-day routes shipped.
  - [`package/package-create-checklist.md`](./package/package-create-checklist.md) — **updating a saved itinerary in one save (§9, high priority)**, **who can join and child prices (§13, high priority)**, a complete "missing to publish" list, removing debug logs that print sensitive data, and two decisions.
  - [`package/my-activities-checklist.md`](./package/my-activities-checklist.md) — **saving the departure calendar in one request (§5, high priority)**, group size and cancelling with bookings (§3), and card fields, filters and figures for the vendor portal's My Activities pages.
  - [`package/trek-access-checklist.md`](./package/trek-access-checklist.md) — (later) an experience role plus an approved trek role on one profile. Trek-role levels, team levels and admin access shipped.
  - [`team/team-accounts-checklist.md`](./team/team-accounts-checklist.md) — **under-qualified teams must stop taking bookings (§6, high priority)**; optional: remember the active account server-side. Team editing, per-account lists, "my teams" and membership changes shipped.
- [`done/`](./done/) — implemented checklists, kept for their decisions ("Resolution" sections): [`location/`](./done/location/), [`master-trek/`](./done/master-trek/), [`admin/`](./done/admin/), [`onboarding/`](./done/onboarding/), [`package/`](./done/package/), [`team/`](./done/team/).

When backend ships a checklist, set its **Status** to Implemented, add a "Resolution" section, and move it to the matching folder under `done/`. When most of it ships, split it: the implemented part (with its Resolution) goes under `done/`, and only the open items stay here.
