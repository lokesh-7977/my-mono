# Create package (vendor wizard) — backend checklist

**Status:** Open: only the report of old packages with child prices must still be run (§13). The rest shipped, on 2026-12-11 (see [`../done/package/package-create-checklist.md`](../done/package/package-create-checklist.md)).

**Audience:** Backend team and product.

**Product context:** [`../../context/package/package-creation.md`](../../context/package/package-creation.md).

---

## 4. Single-day treks

- [x] Single-day treks show hours (2026-12-19): the derived duration tag says "6 Hours" when `durationHours` is set, else "1 Day". New drafts copy `durationHours` from the trek; a multi-day itinerary clears it. Was: decide how to show them. The API returns `durationHours` and `itineraryType` next to `durationDays`; the derived duration tag still says "1 Day".

## 6. Itinerary details

- [x] `distanceKm` and `altitude` stay required on every day (backend default, 2026-12-19): trekkers compare days by them.

## 9. Updating a saved itinerary (high priority)

A vendor must be able to change **everything** about an itinerary after saving it, in one save. Today:

- Single days can be edited, added and removed, but the **type** (multi-day / single-day) and the **route template** can't: both are set only by `POST /{id}/itinerary`, which answers 409 while days exist.
- The workaround, deleting every day and posting again, risks losing the itinerary, and without a `routeId` the package keeps the old one.
- The vendor portal sends one request per day, so a failure halfway leaves the itinerary **partly saved**. For timed stops, a request can also be refused for an order that is only wrong until the next request.

- [x] `PUT /api/package/{id}/itinerary` with `{ routeId?, itineraryType, days }`: replaces the whole itinerary in **one transaction** (all or nothing). Send a day's `id` to keep that day; days left out are removed. Without `routeId`, clear the package's. Same validation, editors and `durationDays` update as `POST`. Returns the saved itinerary.
- [x] Works on drafts and on published packages.

**Done when** a vendor can reopen a saved itinerary, switch its route or type, change several days and save once; if anything is invalid, the old itinerary is untouched.

## 10. What is missing to publish

- [x] `missingForPublish` (`GET /{id}`) reports only the gallery, inclusions, packing list and fitness. `publishPackageService` also refuses a package without a title, location, duration, difficulty or itinerary, so a draft with no itinerary can return an empty list and still get a 400. Build one list with **every** publish rule, and use it for both.

## 11. API clean-up

- [x] **Remove debug logs that print sensitive data (important).** Use `logger` without personal or payment data where a log is still needed:
  - `lib/jwt.service.ts` (contents of every access token) and `lib/google.service.ts` (the Google login payload: name, email);
  - `services/payment.service.ts` ("CREATED ORDER", "FETCHED ORDER": full Razorpay orders). The second `razorpay.orders.fetch` seems to exist only for that log; drop it if so;
  - `services/team.service.ts` ("TEAM ACCESS CHECK", "TEAM MEMBER FOUND"), `repositories/master-trek.repository.ts` and `lib/razorpay.service.ts`.
- [x] Fix wrongly encoded characters in comments ("Â§" instead of "§") in `services/package.service.ts` and `validators/package.validator.ts`. Save both as UTF-8.

## 12. The intro is the vendor's own

Product decision (2026-12-16): the package intro is **not** prefilled from the master trek. Vendors write their own.

- [x] `POST /api/package` stops copying the trek's `description` into the new draft (`createPackage` in `repositories/package.repository.ts`). Leave it `null`. Name, place, distance, difficulty and duration are still copied. Until then the vendor portal clears it with an extra `PATCH /{id}/basics`, which can then be removed.
- [x] Refuse to publish without a description, and include it in the list of what is missing (§10). Today a package with an empty intro can go live.

## 13. Who can join, and child prices (high priority)

**Product context:** [`package-creation.md`](../../context/package/package-creation.md) §4.

The Pricing step asks who can join, the child ages and what children pay. The form is built, but the API has no fields for it, so the portal tells vendors those choices aren't saved. The website can't offer children either.

**On the package**

- [x] `participants`: `ADULTS_ONLY` | `ADULTS_AND_CHILDREN` | `ALL_AGES`, default `ADULTS_ONLY`.
- [x] `minChildAge` and `maxChildAge`: whole numbers 1 to 18, both included, minimum not above maximum; or `null`. Both required to publish with `ADULTS_AND_CHILDREN`; stored as `null` with the other two. Anyone older than the maximum is an adult.
- [x] `defaultAdultPrice` and `defaultChildPrice` in rupees, next to `defaultPrice`. As on a departure: either `defaultPrice`, or both of the others. **A child price of `0` is allowed and means children are free.** Refuse child prices with `ADULTS_ONLY`.
- [x] `PATCH /{id}/inclusions` accepts all five (`null` clears a price or an age) and returns them; `GET /{id}` returns them too. **Use these names:** the portal starts saving them, and drops its notice, as soon as `GET /{id}` returns `participants`.
- [ ] Existing packages are `ADULTS_ONLY`. Run `pnpm --filter api report:child-prices` on production: it lists those with a child price on a departure, so staff can ask the vendors for the child ages. Their old child prices may stay when the departure is edited.

**On departures**

- [x] Accept `childPrice: 0` in `POST /{id}/schedules` and `PATCH /{id}/schedules/{scheduleId}`. Prices must be above 0 today. `adultPrice` still must.
- [x] `POST /{id}/schedules` without prices starts from the package's adult and child prices when it has them, as it does from `defaultPrice`.

**On the website and bookings**

- [x] `GET /package/public/{id}` returns `participants`, `minChildAge` and `maxChildAge`.
- [x] `POST /api/booking` refuses `childCount` above 0 on an `ADULTS_ONLY` package (400). It accepts any number of children today.
- [x] `POST /api/booking` takes `guardianConfirmed: true`, required when `childCount` is above 0 (400 without it), and stores it with the time. The booking popup already asks: "I'm the legal guardian of all the children on this booking and will be with them throughout the trek. They meet the vendor's age requirements." Show it to the vendor on the booking.
- Until `participants` is returned, the website offers children when any open departure has a child price (`apps/web/lib/child-policy.ts`), and shows no ages.
- [x] Finding child-friendly treks (a filter and a badge) builds on these fields: [`all-packages-listing-checklist.md`](../done/package/all-packages-listing-checklist.md) §2.
- [x] Each child's age is **optional** (2026-12-19): `childAges: [5, 8]` on `POST /api/booking`. When sent, there must be one for each child, within the package's ages; stored and shown to the vendor. Without it the trekker only confirms, as today.

**Done when** a vendor can set a trek to children from 5 to 12 with their own price, the form shows it again on the next visit, new departures start from both prices, and a child can't be booked on an adults-only trek.
