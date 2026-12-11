# Checklists

Backend handover checklists for the public pages, plus the frontend integration tracker.

- [`frontend-integration-checklist.md`](./frontend-integration-checklist.md) — what the web app and the admin portal do with the API, page by page.
- **Open** (waiting on backend or a decision), by area. Each keeps only what is left; the implemented part is under `done/`:
  - [`admin/admin-access-checklist.md`](./admin/admin-access-checklist.md) — production admin origin, shared login domain, vendor trek limits, media ids instead of image URLs.
  - [`location/location-lookup-checklist.md`](./location/location-lookup-checklist.md) — location ids on other forms, staging seed of all states, precomputed ancestor paths (proposal).
  - [`onboarding/onboarding-profile-checklist.md`](./onboarding/onboarding-profile-checklist.md) — client decisions (certificate number, year of issue, resolved permanent address), locking all of onboarding on submit, regions worked in as location ids, and onboarding status in the session.
  - [`package/upcoming-departures-checklist.md`](./package/upcoming-departures-checklist.md) — the "popular" product decision (2g).
  - [`package/all-packages-listing-checklist.md`](./package/all-packages-listing-checklist.md) — Eco Rating for the all packages page (needs a product definition). The listing itself is done.
  - [`master-trek/master-trek-routes-checklist.md`](./master-trek/master-trek-routes-checklist.md) — single-day master trek routes (route type flag, timed stops, duration in hours; same model as package itineraries) and filling the route days' start, end, distance, duration and altitude, which are empty on every route today.
  - [`package/package-create-checklist.md`](./package/package-create-checklist.md) — the vendor create-package wizard: read a draft back, difficulty from the trek, default price and group size, single-day treks (hours, timed stops instead of Day 01).
  - [`package/trek-access-checklist.md`](./package/trek-access-checklist.md) — who may create trek packages: experience roles get no trek access, teams count only trek-role members, admins can create packages, and (later) an experience role plus an approved trek role on one profile.
  - [`team/team-accounts-checklist.md`](./team/team-accounts-checklist.md) — personal and team accounts: team packages editable by the team, package lists per account, a "my teams" endpoint for the avatar switcher, leaving and removing members.
- [`done/`](./done/) — implemented checklists, kept for their decisions ("Resolution" sections): [`location/`](./done/location/), [`master-trek/`](./done/master-trek/), [`admin/`](./done/admin/), [`onboarding/`](./done/onboarding/), [`package/`](./done/package/).

When backend ships a checklist, set its **Status** to Implemented, add a "Resolution" section, and move it to the matching folder under `done/`. When most of it ships, split it: the implemented part (with its Resolution) goes under `done/`, and only the open items stay here.
