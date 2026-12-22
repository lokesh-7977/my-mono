# Checklists

Backend handover checklists for the public pages, plus the frontend integration tracker.

- [`frontend-integration-checklist.md`](./frontend-integration-checklist.md) — what the web app and the vendor portal do with the API, page by page; and **shimmer loading states and page speed** (§9), with a case study of why Next.js pages wait.
- **Open**, by area (2026-12-19). The backend code for these is written; what is left needs production access, staff data or the website. The implemented part is under `done/`:
  - [`onboarding/onboarding-profile-checklist.md`](./onboarding/onboarding-profile-checklist.md) — **urgent: create the private bucket and move the existing identity documents (§4)**.
  - [`package/public-pages-speed-checklist.md`](./package/public-pages-speed-checklist.md) — host the API in Mumbai next to the database, then measure.
  - [`admin/admin-access-checklist.md`](./admin/admin-access-checklist.md) — the production admin origin and the shared login domain.
  - [`package/package-create-checklist.md`](./package/package-create-checklist.md) — run the report of old packages with child prices (§13).
  - [`master-trek/master-trek-routes-checklist.md`](./master-trek/master-trek-routes-checklist.md) — staff fill the route days' start, end, distance, duration and altitude.
  - [`package/public-departures-checklist.md`](./package/public-departures-checklist.md) — make six months the default once the website asks for them.
  - [`booking/checkout-contact-details-checklist.md`](./booking/checkout-contact-details-checklist.md) — save checkout contact details to the account and return them from `/auth/me`.
- [`done/`](./done/) — implemented checklists, kept for their decisions ("Resolution" sections): [`location/`](./done/location/), [`master-trek/`](./done/master-trek/), [`admin/`](./done/admin/), [`onboarding/`](./done/onboarding/), [`package/`](./done/package/), [`team/`](./done/team/).

When backend ships a checklist, set its **Status** to Implemented, add a "Resolution" section, and move it to the matching folder under `done/`. When most of it ships, split it: the implemented part (with its Resolution) goes under `done/`, and only the open items stay here.
