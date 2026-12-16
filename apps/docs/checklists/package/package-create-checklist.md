# Create package (vendor wizard) — backend checklist

**Status:** Open. Start with §9 (updating a saved itinerary). Also left: the publish list (§10), API clean-up (§11), the intro (§12) and two decisions (§4, §6); the rest shipped on 2026-12-11 (see [`../done/package/package-create-checklist.md`](../done/package/package-create-checklist.md)).

**Audience:** Backend team and product.

**Product context:** [`../../context/package/package-creation.md`](../../context/package/package-creation.md).

---

## 4. Single-day treks

- [ ] Decide how the public package page and the cards show duration for single-day treks ("6 hours" instead of "1 day"). The API returns `durationHours` and `itineraryType` next to `durationDays`; the derived duration tag still says "1 Day".

## 6. Itinerary details

- [ ] Decide whether `distanceKm` and `altitude` stay required on every day (they are today).

## 9. Updating a saved itinerary (high priority)

A vendor must be able to change **everything** about an itinerary after saving it, in one save. Today:

- Single days can be edited, added and removed, but the **type** (multi-day / single-day) and the **route template** can't: both are set only by `POST /{id}/itinerary`, which answers 409 while days exist.
- The workaround, deleting every day and posting again, risks losing the itinerary, and without a `routeId` the package keeps the old one.
- The vendor portal sends one request per day, so a failure halfway leaves the itinerary **partly saved**. For timed stops, a request can also be refused for an order that is only wrong until the next request.

- [ ] `PUT /api/package/{id}/itinerary` with `{ routeId?, itineraryType, days }`: replaces the whole itinerary in **one transaction** (all or nothing). Send a day's `id` to keep that day; days left out are removed. Without `routeId`, clear the package's. Same validation, editors and `durationDays` update as `POST`. Returns the saved itinerary.
- [ ] Works on drafts and on published packages.

**Done when** a vendor can reopen a saved itinerary, switch its route or type, change several days and save once; if anything is invalid, the old itinerary is untouched.

## 10. What is missing to publish

- [ ] `missingForPublish` (`GET /{id}`) reports only the gallery, inclusions, packing list and fitness. `publishPackageService` also refuses a package without a title, location, duration, difficulty or itinerary, so a draft with no itinerary can return an empty list and still get a 400. Build one list with **every** publish rule, and use it for both.

## 11. API clean-up

- [ ] **Remove debug logs that print sensitive data (important).** Use `logger` without personal or payment data where a log is still needed:
  - `lib/jwt.service.ts` (contents of every access token) and `lib/google.service.ts` (the Google login payload: name, email);
  - `services/payment.service.ts` ("CREATED ORDER", "FETCHED ORDER": full Razorpay orders). The second `razorpay.orders.fetch` seems to exist only for that log; drop it if so;
  - `services/team.service.ts` ("TEAM ACCESS CHECK", "TEAM MEMBER FOUND"), `repositories/master-trek.repository.ts` and `lib/razorpay.service.ts`.
- [ ] Fix wrongly encoded characters in comments ("Â§" instead of "§") in `services/package.service.ts` and `validators/package.validator.ts`. Save both as UTF-8.

## 12. The intro is the vendor's own

Product decision (2026-12-16): the package intro is **not** prefilled from the master trek. Vendors write their own.

- [ ] `POST /api/package` stops copying the trek's `description` into the new draft (`createPackage` in `repositories/package.repository.ts`). Leave it `null`. Name, place, distance, difficulty and duration are still copied. Until then the vendor portal clears it with an extra `PATCH /{id}/basics`, which can then be removed.
- [ ] Refuse to publish without a description, and include it in the list of what is missing (§10). Today a package with an empty intro can go live.
