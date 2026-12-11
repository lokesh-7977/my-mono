# Create package (vendor wizard) — backend checklist

**Status:** Open (2026-12-11).

**Audience:** Backend team.

**Scope:** what the vendor portal's (`apps/admin`) "Add new package" wizard (`/treks/new`: Select Trek → Basics → Itinerary → Inclusions) needs from `/api/package/*` beyond what it accepts today. The wizard creates a draft when the vendor picks a trek, then saves each step.

**Product context:** [`../../context/package/package-creation.md`](../../context/package/package-creation.md).

**Related:** [`trek-access-checklist.md`](./trek-access-checklist.md) (who can create packages on which treks), [`../team/team-accounts-checklist.md`](../team/team-accounts-checklist.md) (team packages), [`../../context/package/trek-access-rules.md`](../../context/package/trek-access-rules.md).

---

## 1. Read a draft back (blocks resuming)

The package API can write a draft (`POST /`, `PATCH /{id}/basics`, `PATCH /{id}/inclusions`, itinerary) but the owner can't read basics or inclusions back: `GET /public/{id}` returns published packages only, and `GET /my-activities` is a list. After a reload, Back, or "Save Draft", the wizard can't refill its steps, and a draft can't be resumed.

- [ ] `GET /api/package/{id}` for the owner (and, once teams ship, the team's members): status, master trek summary (`id`, `name`, `difficulty`, `durationDays`, `distanceKm`, `maxAltitude`, `locationId`), basics (`title`, `description`, `galleryImages`, `locationId`, `distanceKm`, `durationDays`, `durationHours`, ascent/descent), inclusions (`highlights`, `inclusions`, `exclusions`, `packingList`, `fitnessAndExperienceRequirement`), the default price and group size (§3), and the chosen `routeId`.
- [ ] Same shape as the `PATCH` responses, so the vendor portal can cache one and update it from the other.

## 2. Difficulty is the trek's, not the package's

`PATCH /{id}/basics` accepts `difficulty`, and package creation checks the vendor's level against the **master trek's** difficulty only. So a vendor could relabel their package's difficulty, for example show a Pro trek as Easy to trekkers.

- [ ] Take the difficulty from the master trek: ignore (or reject) `difficulty` on `PATCH /basics`, and return the trek's difficulty on the package.
- [x] Set `Package.difficulty` from the master trek when the draft is created. Already done: `POST /api/package` copies the trek's `title`, `description`, `locationId`, `difficulty`, `durationDays` and `distanceKm` into the draft (`createPackage` in `package.repository.ts`), so publish has a difficulty even if the vendor portal never sends one.
- [ ] Keep `locationId` and `distanceKm` editable (decided 2026-12-11): a trail can cross a state border, so the vendor may name a specific place; and a master trek's distance is approximate across its routes, so the vendor may give their route's exact distance. Prefill both from the master trek.

## 3. Default price and group size (important)

The Inclusions step asks for a **base price** and an **approximate group size**, but `Package` has no fields for them: prices (`pricePaise`, `adultPricePaise`, `childPricePaise`) and seats (`availableSeats`) live only on `PackageSchedule`. The vendor portal collects both and can't send them.

They are the package's **estimates**, used to prefill every new departure. Each departure still has its own price and seats, but with defaults a vendor can often just pick dates and publish.

- [ ] Add to `Package`: `defaultPricePaise Int?` (per trekker, paise like the schedule prices) and `defaultGroupSize Int?`.
- [ ] Accept them on `PATCH /{id}/inclusions` (or `/basics`) as rupees (`defaultPrice`, `defaultGroupSize`), like other money inputs, and return them in §1.
- [ ] `POST /{id}/schedules`: when price or seats are missing, use the package defaults.

## 4. Single-day treks and duration in hours

The itinerary is stored as days: `PackageItineraryDay.dayNumber` (unique per package) and `Package.durationDays`. That fits multi-day treks, but a **single-day** trek (for example a 6-hour hike) has no days to number. Its itinerary is a sequence of stops through the day (06:00 start at the base, 09:30 summit, 12:00 lunch at the meadow…), and labelling them "Day 01, Day 02" is wrong.

- [ ] Duration: accept the trek's duration in **hours** (`durationHours Int?` on `Package`, set on `PATCH /basics`) for single-day treks, keeping `durationDays` for multi-day ones, so lists and filters stay structured (filters by days treat single-day treks as 1 day).
- [ ] Itinerary items for single-day treks: an order and a time of day instead of a day number, for example `sequence Int` + `time String` ("06:00"), with `dayNumber` only for multi-day treks. Either one model with both kinds (`type: DAY | STOP`) or a package-level flag (`itineraryType: MULTI_DAY | SINGLE_DAY`) that decides which fields are required.
- [ ] Decide how the public package page and the cards show duration for single-day treks ("6 hours" instead of "1 day").
- [ ] **Flag master trek routes as single-day or multi-day** (details and staff route editor: [`../master-trek/master-trek-routes-checklist.md`](../master-trek/master-trek-routes-checklist.md)). `TrekRoute` has no such field today, so neither the route template nor the vendor portal can tell which kind of itinerary a route describes. Add it to the route (for example `itineraryType: MULTI_DAY | SINGLE_DAY`, set by staff when creating the route), return it from `GET /{id}/routes` and `GET /{id}/itinerary/{routeId}`, and store single-day template stops with a time instead of a day number (same model as the package's items above). The vendor portal's itinerary editor will use it as the **default** for its Multi Day / Single Day switch. The vendor can still change it (decided 2026-12-11): a vendor may know a faster line that does a usually multi-day route in one day, so the package's own type (§4 above) is what's stored, not the route's.

## 5. The route template is optional

A master trek's routes (`TrekRoute` + `TrekItineraryDay`) are staff's **rough estimate** of a trail, averaged from many professionals. A vendor runs their own version of it: "Via Sangla" can be a 2-, 3- or 4-day trek depending on the trail they choose. The route exists only so a vendor doesn't type a 15-day itinerary from scratch; the package's itinerary is the vendor's own (decided 2026-12-11).

Today `POST /{id}/itinerary` **requires** `routeId` (`CreatePackageItinerarySchema`), so a vendor can't start from scratch.

- [ ] Make `routeId` **optional** on `POST /{id}/itinerary`. With it: the days are the vendor's (prefilled from the template by the vendor portal), `Package.routeId` records the template, and ascent/descent are prefilled from the route as now. Without it: `Package.routeId` stays null and nothing is prefilled.
- [ ] Don't compare a package's days with the route (count or content). The vendor may add, remove and rewrite days freely. This is how it works today; keep it.
- [ ] Don't require a route anywhere else (publish, public detail, cards). Where a route name is shown, treat it as optional ("based on Via Sangla").
- [ ] Duration follows the itinerary: set `durationDays` from the number of multi-day itinerary days (or check they match on publish), so a 6-day itinerary can't sit on a package that says 4 days.

## 6. Itinerary details (decided 2026-12-11)

- [x] **One photo per itinerary item.** The vendor portal sends `imageUrls: [url]`; the API already takes an array.
- [x] **Distance and altitude as numbers** (`distanceKm`, `altitude` in metres), as the API already expects.
- [ ] **Optional day fields are required by the API.** `PackageItineraryDaySchema` (used by `POST /{id}/itinerary` and `POST /{id}/itinerary/day`) requires every field: `startLocation`, `endLocation`, `duration` (strings), `distanceKm` and `altitude` (positive numbers), `imageUrls`. The database columns are optional. Make `startLocation`, `endLocation` and `duration` optional (decided: start and end are optional), and decide whether `distanceKm` and `altitude` are required per day. Until then the vendor portal sends `""` for blank text fields and requires distance and altitude on every day.
- [ ] Altitude unit: confirm metres (the vendor portal shows feet on trek cards and converts).

## 7. Publish without departures (decided 2026-12-11)

A package created by a **vendor** (or by staff) should go live as soon as its mandatory fields are filled (basics, itinerary, inclusions), so trekkers can find it and **enquire** even before the vendor schedules dates. Departures are added later and make it bookable.

Today `POST /{id}/publish` refuses a package without a schedule ("At least one schedule is required before publishing", `publishPackageService`), so the wizard can't publish at the end of Inclusions.

- [ ] Drop the schedule requirement from publish. Keep the others: title, location, duration, difficulty, at least one itinerary day, and (new) the inclusions step (`inclusions` or `exclusions`, `packingList`, `fitnessAndExperienceRequirement`) and at least 5 gallery images, matching the vendor portal's required fields.
- [ ] Public lists and the package detail page handle a published package with no upcoming departure: listed with no price ("Enquire for dates"), detail page shows **Enquire Now** without a slot picker or **Book Now**. (The all packages listing already returns such packages with a null price.)
- [ ] Booking still needs an open departure: `POST /api/booking` rejects a package without one.

**Frontend once this ships:** Save and Continue on Inclusions saves the step, then calls `POST /{id}/publish`; the success screen says the package is live and offers "Add departures" (schedule editor) to make it bookable. Until then the vendor portal shows "Draft saved — add departures to publish".

## 8. Admins

- [ ] Admins can create packages on any trek: covered in [`trek-access-checklist.md`](./trek-access-checklist.md) §2.

**Done when** a vendor can pick a trek, fill Basics (difficulty from the trek, their own region and distance), add an itinerary from a route template or from scratch (days, or timed stops for a single-day trek), set a default price and group size, publish without any departure (trekkers can enquire), reload at any step and see everything filled in, and a new departure is prefilled with the defaults.
