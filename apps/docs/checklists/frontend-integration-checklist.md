# Frontend integration checklist (`apps/web`, `apps/admin`)

**Status as of 2026-12-07, branch `j-dev`.** Tracks how far the public pages are wired to the live API after the backend shipped the checklists in [`done/location/`](./done/location/), [`done/master-trek/`](./done/master-trek/) and [`done/package/`](./done/package/). The backend checklists record *what the API provides*; this one records *what the web app does with it*.

Legend: `[x]` done · `[ ]` to do · **Blocked** needs data, a decision or another team.

---

## 1. Location page — `/location/[locationSlug]`

Endpoint: `GET /api/location/slug/{slug}` (API report #91).

- [x] Page content (tagline, hero, overview, backdrop, highlights, general info) from the API; `lib/location-content.ts` fills placeholder copy when `isCurated: false`.
- [x] Breadcrumb from `ancestors` (`toLocationCrumbs`); levels without a slug render as text.
- [x] Nearby Places carousel from `nearbyPlaces` (distance-ranked); `lib/nearby-places-mock.ts` removed.
- [x] "Most Popular Treks" carousel from `popularTreks` — full trek cards (price, rating, distance, altitude); the location's own treks first, then children, then nearby. Hidden when empty.
- [x] `revalidate = 300` so prices refresh.
- [x] Section name: the API now also returns the list as `treksNearby` ("treks in and around this location", not booking popularity). `popularTreks` stays as a deprecated alias with the same data; switch to `treksNearby`, then backend can drop the alias.
- **Blocked:** 4 staging locations have no written copy (India, Uttarkashi, Chamoli, Rudraprayag) and show placeholder text until an admin writes it via `PATCH /api/location/{id}`.

## 2. Master trek page — `/trek/[trekSlug]`

Endpoints: `GET /api/master-trek/public/slug/{slug}` (#86), `GET /api/package/master-trek/{id}` (#95), `GET /api/master-trek/public/slug/{slug}/weather` (#102), `GET /api/master-trek/public/featured` (#93).

- [x] Summary and Highlights from `summary` / `highlights`; both hidden when empty. `trek-summary-mock` removed.
- [x] How to Reach modal from structured `howToReach: { mode, description }[]`; `how-to-reach-mock` removed.
- [x] FAQs, itinerary routes, gallery, breadcrumb (`locationAncestors`), Nearby Places (`nearbyLocations`).
- [x] Packages carousel from the listing endpoint with the default sort (most booked). The demo filter form and pagination were removed; the page no longer reads `searchParams`.
- [x] Weather modal: lazy fetch on first open; `climate` and `current` render independently (current conditions still show when a trek has no stored profile); loading and error states. `weather-mock` removed; types in `api/trek/trek.types.ts`.
- [x] Featured Treks carousel from `/public/featured`.
- [x] Trek cards are not rendered when a trek has no bookable price (`startingPrice: null`).
- [ ] Carousels count items before cards hide themselves: if every trek in a list is unpriced, the heading shows with no cards. Filter unpriced treks before the length check.
- **Blocked:** 4 staging treks have no climate profile (Open-Meteo rate limit). Re-run `pnpm --filter api exec tsx src/scripts/backfill-climate-profiles.ts`.
- **Blocked (release gate):** Open-Meteo's free tier is non-commercial; production needs their paid plan (key goes in `apps/api/.env`) or another provider.

## 3. Package page — `/trek/[trekSlug]/[packageId]`

Endpoints: `GET /api/package/public/{id}` (#61), `POST /api/package/{id}/enquiries` (#96).

- [x] Ascent / Descent stat cards from `ascentDistanceKm`, `ascentTime`, `descentDistanceKm`, `descentTime`; a card shows only when that leg is entered. Times are stored as a plain number of hours (`"4.5"`); `package-stats.tsx` adds the unit.
- [x] Highlights from `highlights` (hidden when empty).
- [x] Header badges from `tags` (resolved and capped by the API) plus the location chip.
- [x] Trek-leader card from `trekLeader`: badges (approved certifications + platform badges), experience years, bio, rating, review count, quote. Zero reviews and null rating are hidden.
- [x] Send Enquiry posts to the live endpoint: optional preferred date (shared `DatePicker`, single mode) and group size; logged-in users are prefilled and the enquiry is linked to their account; phone rule matches the API.
- [x] All package mocks removed (`package-ascent-descent`, `package-guide`, `package-highlights`, `package-enquiry`, `package-vendor`).
- [ ] **Design check:** Preferred date and Group size are not in the design. Confirm with design, or remove.
- [ ] **Needs a decision: the vendor's packing list is never shown.** Vendors must fill in "Things to Carry" to publish, and the API returns it as `packingList`, but the page's "Things to Carry" pop-up (`components/trek/things-to-carry-modal.tsx`) shows only our standard list for the trek's difficulty (`lib/trek-gear-constants.ts`). Decide: the vendor's items first with the standard list below (suggested), only the vendor's items, or keep the standard list and stop requiring vendors to write one. No backend change needed for the first two.
- [ ] **Child-friendly filter** in the packages list (`components/trek/packages/package-filter-bar.tsx`) and on the All Packages page: a "Child friendly" checkbox, then an optional child's age. Show the badge on cards and the package page. See [`package/all-packages-listing-checklist.md`](./done/package/all-packages-listing-checklist.md) §2; the API is ready.
- [ ] Package card tag chips are commented out in `components/shared/package-card.tsx`; restyle and restore (the API already sends them, including "New" / "Almost Full").
- [x] `ascentTime` / `descentTime` are numeric hours: package basics and master trek routes accept a number (or numeric string) above 0 and up to 48 and refuse free text such as "4-5 hrs". Still returned as a numeric string ("4.5"), so the frontend's parsing keeps working. `db:post-push` rewrites old values with one number ("4 hours" → "4") and counts ranges it can't read, for staff to fix.
- **Blocked:** `ENQUIRY_NOTIFY_EMAIL` is not set in `apps/api/.env`, so enquiries are stored and visitors get a confirmation, but nobody at Scoutripper is notified.
- [x] Guide rating, review count and quote have staging data: the seed adds reviewed bookings (see section 6).

## 4. Homepage — `/`

- [x] Featured Treks from `/api/master-trek/public/featured`.
- [x] Popular Treks is off the homepage (2026-12-18): it isn't in the design, and took the place of Curated Experiences.
- [x] "Popular Upcoming Departures" uses `GET /api/package/upcoming-departures` (`components/home/upcoming-departures.tsx`), rows shown as returned, streamed with a shimmer. The mock list is deleted. Cards open their package pages and show the trek name, distance, height and rating (2026-12-18); see [`package/upcoming-departures-checklist.md`](./done/package/upcoming-departures-checklist.md).
- [ ] "Curated Experiences" (`components/home/curated-experiences.tsx`) still uses `MOCK_FEATURED_TREKS` from `lib/featured-treks-mock.ts`. Decide its source (featured treks, or an experiences endpoint) and delete the mock.
- **Blocked:** Popular Treks is empty until there are 3+ confirmed/completed bookings per trek in the last 90 days.

## 5. Shared

- [x] `api/service/api-handler.ts` surfaces API validation messages (ZodError issue list) instead of "Request failed".
- [x] `components/shared/date-picker.tsx`: `mode="single"` added (range stays the default); the calendar reopens on the selected month.
- [x] Trek card: rating badge only when rated; card hidden without a price.

## 6. Staging data (MongoDB Atlas)

Seeded by `apps/api/src/scripts/seed-staging.ts` from the legacy export (`apps/docs/locations_rows.csv`, `apps/docs/treks_rows (1).csv`). Re-running it wipes and rebuilds locations, treks and packages (`--dry-run` to preview; it writes a backup to `apps/api/.staging-backup/`). Run `pnpm --filter api db:post-push` afterwards.

- [x] 14 LGD locations with legacy content, coordinates and hero images (India › Himachal Pradesh / Uttarakhand › districts › towns), plus every other state and union territory from the LGD CSV (`--with-districts` adds districts) so region pickers are complete.
- [x] 12 master treks, 20 packages from the 4 seed vendors, 3 open departures each.
- [x] Ascent/descent estimates (from each trek's real distance) on routes and packages — placeholders, not surveyed values.
- [x] Trek leaders: experience years, bio, approved certifications, "Eco Certified" badge.
- [x] Bookings and reviews: 8 seed travellers (`seed-traveller-*@scoutripper.test`); every package gets one completed past departure with 2–7 paid, reviewed bookings, and most get confirmed bookings from the last 60 days on their last upcoming departure. Enough for Popular Treks, "Most Popular" (3+ bookings in 90 days), "Top Rated" (4 packages at 4.5+ with 6 reviews) and the guide's rating and quote. Placeholder data (`scripts/seed-activity.ts`).
- [x] Departures follow each trek's `bestSeason` (Saturdays in season, two weeks apart; Hampta Pass departs from June). The dry run prints them.

## 7. Admin portal — `apps/admin`

- [x] Shared login with web: the session comes from the same `refreshToken` cookie via `/auth/session`; `/login` offers Google sign-in.
- [x] Routing by role: signed out → `/login`; trekkers (`USER`) → `/onboarding`; vendors and staff → dashboard. Onboarding has its own route group (`app/(onboarding)`).
- [ ] **Account menu on the avatar** (log out, switch account) in every top bar. Log Out is only in the dashboard sidebar today, so pages with the focus bar (onboarding, create package) have no way to log out: a trekker who signed in with the wrong Google account must log out on the main site.
- [ ] Onboarding shows "under review" (or "rejected" with the reason) once the application is submitted, instead of the form again. Needs the onboarding API wired first.
- [ ] Exit in the focus bar leaves without asking to save; add a confirm once drafts are saved to the API.
- [ ] Dashboard (`/`) uses placeholder data (`components/dashboard/dashboard-data.ts`); wire `GET /api/vendor/dashboard` and `/api/vendor/bookings`.
- **Blocked:** vendor API calls (Select a Trek, create package, schedules) until backend ships section 2 of [`admin/admin-access-checklist.md`](./admin/admin-access-checklist.md) (tokens carry the current role).

## 8. Dev notes

- `revalidate = 300` is set on the public pages but has no effect yet: every visit loads its data again (section 9).
- After `prisma generate` / `db push`, rebuild the database package (`pnpm --filter @mono/database build`): the API imports its compiled `dist/`.
- The web app calls the API on `NEXT_PUBLIC_API_URL` (port 4000). "Request failed" with status 500 and no message means the API is not running.

## 9. Loading states and page speed

**Decision (2026-12-17):** content that is loading shows a **shimmer** in the shape of what is coming, on the website and in the vendor portal. No spinner for loading a page, a list or a form: it doesn't fit the app's look and says nothing about what will appear.

A spinner or a changed label stays right for an **action** the user started and is waiting on: "Saving…" in a button, a photo's upload progress, the next page of a dropdown.

### Case study: why Next.js shows "Rendering…" and the page waits

**What was seen.** A package page open in one tab took over 2 seconds to open in a second tab, with nothing on screen but the "Rendering…" label of Next's development tools. Nothing had changed in between.

**What was measured** (development, database in the cloud, signed out, second and later visits):

| Request | Time |
|---|---|
| `/trek/triund-trek/{packageId}`, until the first byte | 2.2 to 3.2 s |
| `/trek/triund-trek`, until the first byte | 2.9 to 3.3 s |
| `/trek/triund-trek/packages`, until the first byte | 1.7 to 2.6 s |
| `/location/dharamshala`, until the first byte | 1.1 to 1.3 s |
| `/host/{hostId}`, until the first byte | 0.9 s |
| `/`, until the first byte | 0.7 s |
| A page that doesn't exist (no data to load) | 0.04 s |
| API: `GET /package/public/{id}` alone | 1.5 to 1.8 s |
| API: `GET /master-trek/public/featured` alone | 0.5 s |
| One tiny database query | about 100 ms |

**Why it happens.** The code was already compiled; the time goes to data. Four causes add up:

1. **The server waits for everything.** A Server Component page is sent once all its `await`s are done, unless part of it is inside `<Suspense>` or the route has a `loading.tsx`. No route has a `loading.tsx`, and the package page had no `<Suspense>`, so even Featured Treks at the bottom held back the top (since fixed).
2. **Nothing is remembered.** `revalidate = 300` on these pages has no effect: the root layout reads the login cookie (`getServerSession`; still so now that it doesn't wait for the answer), which makes every page render per request, and our requests go through axios, which Next's data cache doesn't see. A second tab is a new request and loads everything again.
3. **The queries are slow one after another.** The package endpoint makes many small database queries in sequence, at about 100 ms each. That time is travel from the developer's machine to Mumbai, not the database working (0 to 3 ms), so it should shrink once the API is hosted there.
4. **Development renders on every visit.** That is what the "Rendering…" label means. It isn't shown in production, but causes 1 to 3 are in our code and remain there.

**Is it normal?** Yes, it is Next's default. It isn't user friendly: for 2 seconds a click seems to do nothing.

The backend's part is in [`package/public-pages-speed-checklist.md`](./package/public-pages-speed-checklist.md).

**Lesson.** A shimmer makes the wait clear; remembering data removes it. We need both.

### Website — `apps/web`

`Skeleton` (`components/shared/skeleton.tsx`) already has the shimmer and respects reduced motion. Build page skeletons from it.

- [x] Navbar in a shared layout (`app/(main-app)/layout.tsx`) instead of in every page, so it stays in place while the content below loads (2026-12-17). Pages must not render their own.
- [ ] Shimmer for each route, in the page's own layout so nothing jumps when the content arrives: package page (gallery, title, price box) first, then master trek, its packages list, host, location, team, homepage.
- [x] Package page: Featured Treks is in `<Suspense fallback={<FeaturedTreksSkeleton />}>`, as on the master trek page (2026-12-17).
- [x] Ask once per page (2026-12-17): the trek, package, location and host pages requested the same data twice, for the metadata and the page. `getTrekBySlug`, `getPackageById`, `getLocationPageBySlug` and the host page's `loadHost` are wrapped in React's `cache()`, which shares the answer within one request only.
- [ ] Trek page: ask for the trek and its packages at the same time; the API takes a slug now ([`public-pages-speed-checklist.md`](./done/package/public-pages-speed-checklist.md) §3).
- [ ] **Keep "not found" correct for search engines.** Once a shimmer is sent the status is already 200, so a missing trek, package or host no longer answers 404. Next adds a `noindex` tag, which keeps it out of search results, but some crawlers report a "soft 404". Choose per route: check that it exists before anything streams (the proxy can do this), or accept the tag. Test with a wrong address.
- [ ] Remember public data (treks, packages, hosts, locations, featured treks, languages) for 5 minutes, shared between visitors. Never anything that depends on who is logged in.
- [x] The login check no longer holds back the page (2026-12-17). `app/layout.tsx` starts it without waiting; only the navbar's account button and the enquiry form wait, each in its own `<Suspense>`. Logged-in visitors see a round placeholder, then their avatar, never "Login". Pages show the gain once they have a shimmer (first item above). Read who is logged in with `useSession()`.
- [ ] Booking still checks the live price and seats, as the page can be 5 minutes old.

### Vendor portal — `apps/admin`

- [ ] Move `Skeleton` and the `shimmer` animation to the shared packages (`@repo/ui`, `@repo/tailwind-config`), so both apps use one. Only `apps/web` has them today.
- [ ] Replace `StepLoading` (`components/shared/step-loading.tsx`, a spinner with a label) with a shimmer shaped like what loads. Keep the label for screen readers (`role="status"`):
  - onboarding steps: role, identity, experience, certificates; and the review page;
  - create and edit package: opening the draft, the itinerary step's routes, the itinerary editor's days;
  - My Activities: cards; a trek's page: summary card, figures ("…" today) and departures table;
  - departure calendar.
- [ ] Select a Trek: shimmering rows in the trek list, and a shimmer for the trek's details.
- [ ] A form's shimmer has the same fields, heights and reserved error rows as the form, so the page doesn't jump. Forms still open filled in: the shimmer stays until the saved values are there.

**Done when** no page or form shows a spinner or an empty screen while its content loads, opening a recently visited page is close to instant, and a wrong address never ends up in search results.

**Backend:** the package endpoint's queries run together now (cause 3, 2026-12-17).

## 10. New in the API, not used by the frontend yet (2026-12-19)

### Website

- [ ] **Not taking bookings:** when `takingBookings` is `false` (package page, cards, upcoming departures), hide **Book Now** and show `bookingBlockReason`.
- [ ] Homepage: send `sort=popular` to `GET /api/package/upcoming-departures`; show `almostFull`.
- [ ] Package page: send `months=6`, then load more from `GET /api/package/public/{id}/departures?from={nextFrom}&months=6`; hide the button when `nextFrom` is `null`.
- [ ] Eco Rating: the `minEcoRating` filter and `ecoRating` on cards. Hide the filter while `ecoRatedCount` is 0.
- [ ] Booking: show `paymentSummary.refund` (`IN_PROGRESS` or `REFUNDED`) on a cancelled booking. Optional: `childAges`, one for each child.
- [ ] Trek leader: `trekLeader.roles`.

### Vendor portal

- [x] Group size of saved departures can be changed (2026-12-21); the switch is removed.
- [x] The calendar saves in one request, `PUT /api/package/{id}/schedules` (2026-12-21). New packages no longer get an extra request to clear the trek's description. The calendar follows the package's `participants` instead of guessing from saved child prices.
- [x] My Activities (2026-12-21): the API filters by `state` (Active, Inactive, Draft, and the new Closed) and sends each card's photo, place, distance and height, so a page of cards is one request. A team package without a qualified guide says why on its card (`bookingBlockReason`).
- [x] The itinerary saves in one request, `PUT /api/package/{id}/itinerary` (2026-12-21): all or nothing, and the route and the type (multi-day or single-day) can change after saving.
- [x] Delete a draft from My Activities (2026-12-21): a menu on draft cards, then a confirm (`DELETE /api/package/{id}`; published packages can't be deleted).
- [ ] Difficulty and duration filters in My Activities (the API takes `difficulty`, `minDays`, `maxDays`): the design has them, the page has only Status so far.
- [ ] Ask to cancel a departure with bookings (`POST /api/package/{id}/schedules/{scheduleId}/cancellation-request`); show `cancellationRequest` and `recoveryDeadline` in the departures table.
- [ ] Close a package for good (`PATCH /api/package/{id}/close`). My Activities already shows the `CLOSED` state.
- [ ] Ask for a trek role (`/api/vendor/trek-role-requests`); show `trekRole` next to `vendorType`.
- [ ] Account switcher: `GET` and `PUT /api/team/active-account`. Before someone leaves or is removed, show `GET /api/team/{teamId}/members/{userId}/removal-impact`.

### Staff

- [ ] Review pages: `/api/admin/departure-cancellations`, `/api/admin/trek-role-requests`; the eco rating (`PATCH /api/admin/packages/{id}/eco-rating`).
- [ ] Open a certificate with `GET /api/upload/certifications/{id}/download` (a link for 5 minutes): `certificateUrl` is private now and can't be opened directly.

Details: [`my-activities`](./done/package/my-activities-checklist.md), [`team-accounts`](./done/team/team-accounts-checklist.md), [`trek-access`](./done/package/trek-access-checklist.md), [`upcoming-departures`](./done/package/upcoming-departures-checklist.md), [`all-packages-listing`](./done/package/all-packages-listing-checklist.md).
