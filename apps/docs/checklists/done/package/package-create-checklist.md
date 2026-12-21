# Create package (vendor wizard) — backend checklist

**Status:** Implemented (2026-12-11 and 2026-12-19) except the items left in [`../../package/package-create-checklist.md`](../../package/package-create-checklist.md).

**Audience:** Backend team.

**Scope:** what the vendor portal's "Add new package" wizard (`/treks/new`: Select Trek → Basics → Itinerary → Inclusions) needs from `/api/package/*`. Product context: [`../../../context/package/package-creation.md`](../../../context/package/package-creation.md).

---

- [x] **§1 Read a draft back.** `GET /api/package/{id}` for the package's editors (creator of a personal package, every active member of a team package, ADMIN), any status: status, master trek summary (`id`, `name`, `slug`, `difficulty`, `durationDays`, `durationHours`, `distanceKm`, `maxAltitude`, `locationId`, `coverImageUrl`), basics, ascent/descent, inclusions, `defaultPrice` / `defaultGroupSize`, `routeId` and `route`, `itineraryType`, `itineraryDays`, `scheduleCount` and `missingForPublish`. Field names match the `PATCH` responses.
- [x] **§2 Difficulty is the trek's.** `PATCH /{id}/basics` no longer accepts `difficulty` (dropped if sent); `GET /{id}` returns the master trek's. `POST /` already copied it into the draft. `locationId` and `distanceKm` stay editable, prefilled from the trek.
- [x] **§3 Default price and group size.** `Package.defaultPricePaise` and `defaultGroupSize`, set on `PATCH /{id}/inclusions` as `defaultPrice` (rupees) and `defaultGroupSize` (`null` clears them), returned there and by `GET /{id}`. `POST /{id}/schedules` uses `defaultPrice` as the single price when no price is sent, `defaultGroupSize` as `maxParticipants` when it is missing (400 when neither exists) and `minParticipants` 1.
- [x] **§4 Single-day treks.** `Package.itineraryType` (`MULTI_DAY` | `SINGLE_DAY`), sent on `POST /{id}/itinerary` (default: the route's type, else `MULTI_DAY`; it may differ from the route's). For single-day itineraries `dayNumber` is the stop's order and every stop needs `time` ("HH:MM"), in order; multi-day items refuse `time`. Same model as master trek routes, so a single-day route's template loads unchanged. `Package.durationHours` on `PATCH /basics`; a single-day itinerary counts as 1 day. Cards, lists and the detail page return `durationHours` and `itineraryType`.
- [x] **§5 The route template is optional.** `routeId` is optional on `POST /{id}/itinerary`; without it `Package.routeId` stays null and nothing is prefilled. Days are never compared with the route. `durationDays` follows the itinerary (set on create, add and delete).
- [x] **§6 Optional day fields.** `startLocation`, `endLocation` and `duration` are optional (blank strings are stored as null). Images as `imageMediaIds` (or `imageUrls`): the caller's `ITINERARY_IMAGE` uploads, or photos already on the package or on the trek's route days.
- [x] **§6 Altitude unit.** Metres, documented on the API's day schema; the API and the vendor portal convert to feet for display (confirmed 2026-12-16).
- [x] **§7 Publish without departures.** `POST /{id}/publish` no longer needs a schedule. It needs title, location, duration, difficulty, at least one itinerary day, 5 gallery photos, inclusions or exclusions, a packing list and the fitness and experience requirement; the 400 lists what is missing. Public lists already return such packages with a null price; booking still needs an open departure.
- [x] **§8 Admins.** See the trek access checklist.

## Resolution (backend, 2026-12-11)

Needs `prisma db push`, then `pnpm --filter api db:post-push` (sets `itineraryType` `MULTI_DAY` on existing packages and routes).

**Frontend:** resume from `GET /api/package/{id}`; drop `difficulty` from the Basics payload; send `defaultPrice` / `defaultGroupSize` with Inclusions, then call publish; send `itineraryType` and stop times from the Multi Day / Single Day switch; send media ids from the upload helper.

## Shipped by 2026-12-19 (moved from the open checklist on 2026-12-21)

### 4. Single-day treks

- [x] Single-day treks show hours (2026-12-19): the derived duration tag says "6 Hours" when `durationHours` is set, else "1 Day". New drafts copy `durationHours` from the trek; a multi-day itinerary clears it. Was: decide how to show them. The API returns `durationHours` and `itineraryType` next to `durationDays`; the derived duration tag still says "1 Day".

### 6. Itinerary details

- [x] `distanceKm` and `altitude` stay required on every day (backend default, 2026-12-19): trekkers compare days by them.

### 9. Updating a saved itinerary (high priority)

A vendor must be able to change **everything** about an itinerary after saving it, in one save. Today:

- Single days can be edited, added and removed, but the **type** (multi-day / single-day) and the **route template** can't: both are set only by `POST /{id}/itinerary`, which answers 409 while days exist.
- The workaround, deleting every day and posting again, risks losing the itinerary, and without a `routeId` the package keeps the old one.
- The vendor portal sends one request per day, so a failure halfway leaves the itinerary **partly saved**. For timed stops, a request can also be refused for an order that is only wrong until the next request.

- [x] `PUT /api/package/{id}/itinerary` with `{ routeId?, itineraryType, days }`: replaces the whole itinerary in **one transaction** (all or nothing). Send a day's `id` to keep that day; days left out are removed. Without `routeId`, clear the package's. Same validation, editors and `durationDays` update as `POST`. Returns the saved itinerary.
- [x] Works on drafts and on published packages.

**Done when** a vendor can reopen a saved itinerary, switch its route or type, change several days and save once; if anything is invalid, the old itinerary is untouched.

### 10. What is missing to publish

- [x] `missingForPublish` (`GET /{id}`) reports only the gallery, inclusions, packing list and fitness. `publishPackageService` also refuses a package without a title, location, duration, difficulty or itinerary, so a draft with no itinerary can return an empty list and still get a 400. Build one list with **every** publish rule, and use it for both.

### 11. API clean-up

- [x] **Remove debug logs that print sensitive data (important).** Use `logger` without personal or payment data where a log is still needed:
  - `lib/jwt.service.ts` (contents of every access token) and `lib/google.service.ts` (the Google login payload: name, email);
  - `services/payment.service.ts` ("CREATED ORDER", "FETCHED ORDER": full Razorpay orders). The second `razorpay.orders.fetch` seems to exist only for that log; drop it if so;
  - `services/team.service.ts` ("TEAM ACCESS CHECK", "TEAM MEMBER FOUND"), `repositories/master-trek.repository.ts` and `lib/razorpay.service.ts`.
- [x] Fix wrongly encoded characters in comments ("Â§" instead of "§") in `services/package.service.ts` and `validators/package.validator.ts`. Save both as UTF-8.

### 12. The intro is the vendor's own

Product decision (2026-12-16): the package intro is **not** prefilled from the master trek. Vendors write their own.

- [x] `POST /api/package` stops copying the trek's `description` into the new draft (`createPackage` in `repositories/package.repository.ts`). Leave it `null`. Name, place, distance, difficulty and duration are still copied. Until then the vendor portal clears it with an extra `PATCH /{id}/basics`, which can then be removed.
- [x] Refuse to publish without a description, and include it in the list of what is missing (§10). Today a package with an empty intro can go live.

### 13. Who can join, and child prices (high priority)

- [x] `participants`: `ADULTS_ONLY` | `ADULTS_AND_CHILDREN` | `ALL_AGES`, default `ADULTS_ONLY`.
- [x] `minChildAge` and `maxChildAge`: whole numbers 1 to 18, both included, minimum not above maximum; or `null`. Both required to publish with `ADULTS_AND_CHILDREN`; stored as `null` with the other two. Anyone older than the maximum is an adult.
- [x] `defaultAdultPrice` and `defaultChildPrice` in rupees, next to `defaultPrice`. As on a departure: either `defaultPrice`, or both of the others. **A child price of `0` is allowed and means children are free.** Refuse child prices with `ADULTS_ONLY`.
- [x] `PATCH /{id}/inclusions` accepts all five (`null` clears a price or an age) and returns them; `GET /{id}` returns them too. **Use these names:** the portal starts saving them, and drops its notice, as soon as `GET /{id}` returns `participants`.
- [x] Accept `childPrice: 0` in `POST /{id}/schedules` and `PATCH /{id}/schedules/{scheduleId}`. Prices must be above 0 today. `adultPrice` still must.
- [x] `POST /{id}/schedules` without prices starts from the package's adult and child prices when it has them, as it does from `defaultPrice`.
- [x] `GET /package/public/{id}` returns `participants`, `minChildAge` and `maxChildAge`.
- [x] `POST /api/booking` refuses `childCount` above 0 on an `ADULTS_ONLY` package (400). It accepts any number of children today.
- [x] `POST /api/booking` takes `guardianConfirmed: true`, required when `childCount` is above 0 (400 without it), and stores it with the time. The booking popup already asks: "I'm the legal guardian of all the children on this booking and will be with them throughout the trek. They meet the vendor's age requirements." Show it to the vendor on the booking.
- [x] Finding child-friendly treks (a filter and a badge) builds on these fields: [`all-packages-listing-checklist.md`](./all-packages-listing-checklist.md) §2.
- [x] Each child's age is **optional** (2026-12-19): `childAges: [5, 8]` on `POST /api/booking`. When sent, there must be one for each child, within the package's ages; stored and shown to the vendor. Without it the trekker only confirms, as today.

### Starting prices count only adults (shipped 2026-12-21)

- [x] API starting prices use the cheapest departure with a single or adult fare and return its currency. A departure with only a child fare contributes no starting price. Checked on 2026-12-21: Triund shows ₹999 on the trek page and its package cards (adults ₹999, children ₹799), and sorting by price follows it.
- [x] On the package page and in Popular Upcoming Departures, show the single fare when present and the adult fare for split pricing. For an adult fare of ₹999 and a child fare of ₹799, both views show “from ₹999” (2026-12-21).
