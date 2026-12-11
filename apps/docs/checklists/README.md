# Checklists

Backend handover checklists for the public pages, plus the frontend integration tracker.

- [`frontend-integration-checklist.md`](./frontend-integration-checklist.md) — what the web app and the admin portal do with the API, page by page.
- **Open** (waiting on backend or a decision), by area. Each keeps only what is left; the implemented part is under `done/`:
  - [`admin/admin-access-checklist.md`](./admin/admin-access-checklist.md) — production admin origin, shared login domain, vendor trek limits (decisions), and media ids for reviews, the team logo and staff trek/location images (onboarding and package images shipped).
  - [`onboarding/onboarding-profile-checklist.md`](./onboarding/onboarding-profile-checklist.md) — the certificate number (client decision). The rest shipped.
  - [`package/upcoming-departures-checklist.md`](./package/upcoming-departures-checklist.md) — the "popular" product decision (2g).
  - [`package/all-packages-listing-checklist.md`](./package/all-packages-listing-checklist.md) — Eco Rating for the all packages page (needs a product definition). The listing itself is done.
  - [`master-trek/master-trek-routes-checklist.md`](./master-trek/master-trek-routes-checklist.md) — filling the route days' start, end, distance, duration and altitude (data task and decisions). Single-day routes shipped.
  - [`package/package-create-checklist.md`](./package/package-create-checklist.md) — decisions only: how single-day durations are shown, whether day distance and altitude stay required, altitude unit. The wizard's API shipped.
  - [`package/trek-access-checklist.md`](./package/trek-access-checklist.md) — (later) an experience role plus an approved trek role on one profile. Trek-role levels, team levels and admin access shipped.
  - [`team/team-accounts-checklist.md`](./team/team-accounts-checklist.md) — optional: remember the active account server-side. Team editing, per-account lists, "my teams" and membership changes shipped.
- [`done/`](./done/) — implemented checklists, kept for their decisions ("Resolution" sections): [`location/`](./done/location/), [`master-trek/`](./done/master-trek/), [`admin/`](./done/admin/), [`onboarding/`](./done/onboarding/), [`package/`](./done/package/), [`team/`](./done/team/).

When backend ships a checklist, set its **Status** to Implemented, add a "Resolution" section, and move it to the matching folder under `done/`. When most of it ships, split it: the implemented part (with its Resolution) goes under `done/`, and only the open items stay here.
