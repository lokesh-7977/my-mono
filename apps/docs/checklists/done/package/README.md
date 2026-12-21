# Package page feature docs

Backend checklists for what the public package detail page (`/trek/{trekSlug}/{packageId}`) needs from the API.

- [`package-ascent-descent-stats-checklist.md`](./package-ascent-descent-stats-checklist.md) — Ascent and Descent stat cards. A package owns its own stats (a vendor's variation of a route template), so they need fields on `Package`, prefilled from the route template and exposed in the public package response.
- [`package-tagging-checklist.md`](./package-tagging-checklist.md) — a tagging and badge system for packages: derived facts, computed badges (Most Popular, Top Rated), vendor-chosen tags and platform badges, and where each should live.
- [`package-guide-profile-checklist.md`](./package-guide-profile-checklist.md) — the trek leader card: the API sends only name and avatar, while certifications, years, rating, review count and a testimonial are missing from the response.
- [`package-highlights-checklist.md`](./package-highlights-checklist.md) — the Highlights list: `Package` has no `highlights` field, so a vendor-written string list is proposed.
- [`package-enquiry-checklist.md`](./package-enquiry-checklist.md) — the Send Enquiry form: there is no enquiry endpoint or model, so nothing is stored, emailed or routed, although the confirmation text promises a confirmation email.

- [`public-departures-checklist.md`](./public-departures-checklist.md) — a package's departures in pages of months, for the booking calendar's "Load more dates".
- [`public-pages-speed-checklist.md`](./public-pages-speed-checklist.md) — fewer database trips and a lighter trek response, with the measurements that led to them.
- [`upcoming-departures-checklist.md`](./upcoming-departures-checklist.md) — the homepage's Popular Upcoming Departures, ranked by bookings with `sort=popular`.
- [`my-activities-checklist.md`](./my-activities-checklist.md) — the vendor's package list and departure calendar: states, filters, saving in one request, group size, cancelling with refunds, closing a package.

Related, kept under [`../master-trek/`](../master-trek/): [`trek-packages-listing-checklist.md`](../master-trek/trek-packages-listing-checklist.md) (packages for a master trek, with filters).
