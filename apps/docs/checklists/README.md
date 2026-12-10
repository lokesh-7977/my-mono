# Checklists

Backend handover checklists for the public pages, plus the frontend integration tracker.

- [`frontend-integration-checklist.md`](./frontend-integration-checklist.md) — what the web app and the admin portal do with the API, page by page.
- **Open** (waiting on backend), by area:
  - [`admin/admin-access-checklist.md`](./admin/admin-access-checklist.md) — tokens carrying the current role, shared login across web and admin, logout and refresh-token fixes, Google login response, master trek status filters, image fields verified against our uploads. CORS, roles in tokens (§2), logout (§5), Google login (§6) and refresh grace (§7) are done; left: product decisions, the production admin origin, and the rest of §8.
  - [`location/location-lookup-checklist.md`](./location/location-lookup-checklist.md) — location search filters and pagination for pickers, storing a location id instead of free text, seeding all states on staging, and a proposal for precomputed ancestor paths. Pickers and onboarding `locationId` are done.
  - [`onboarding/onboarding-profile-checklist.md`](./onboarding/onboarding-profile-checklist.md) — permanent address support (hidden in the form until then), changing and reading the vendor role, editing and listing experiences, document fields (certificate number pending a client decision, document type) that block saving the certificate step, and reading the onboarding profile back so the wizard survives a reload. All done except items waiting on client decisions (certificate number, year of issue).
  - [`package/upcoming-departures-checklist.md`](./package/upcoming-departures-checklist.md) — the homepage "Popular Upcoming Departures" carousel. Done except the "popular" product decision (2g).
- [`done/`](./done/) — implemented checklists, kept for their decisions ("Resolution" sections): [`location/`](./done/location/), [`master-trek/`](./done/master-trek/), [`onboarding/`](./done/onboarding/) (language options), [`package/`](./done/package/).

When backend ships a checklist, set its **Status** to Implemented, add a "Resolution" section, and move it to the matching folder under `done/`.
