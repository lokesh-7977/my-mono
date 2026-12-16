# My Activities (vendor package list) — backend checklist

**Status:** Open. The page works today at `/treks` in the vendor portal; these items complete the design and remove a workaround.

**Audience:** Backend team.

**Endpoint:** `GET /api/package/my-activities`

---

## 1. Card fields

Each card shows a photo, distance, altitude, place and seats. The list returns none of these except the seats left, so the portal loads every listed package separately: 8 extra requests per page.

- [ ] Add to each item: the first gallery photo (else the trek's `coverImageUrl`), `location: { id, name }`, `distanceKm`, `difficulty`, and the trek's `maxAltitude` (metres).
- [ ] Add `maxParticipants` to `nextSchedule`, so the card can say "4/12 seats left" instead of "4 seats left".

## 2. Filters and search

The design has Status, Difficulty and Duration filters, and a search by name **or location**. Only status and name work today; the portal leaves the other two filters out.

Product decision (2026-12-16): a published package is **Active** while trekkers can book it, and **Inactive** when it has no upcoming open departure or was deactivated. These are computed, not stored: a published package without departures stays public and can be enquired about.

- [ ] Return the state on each item, and accept it as a filter: `state=ACTIVE|INACTIVE|DRAFT`. Active means **any** upcoming `OPEN` departure has seats left. The list returns only the next departure, so the portal can't see that a later one still has seats, and counts a sold-out next departure as Active. It also reads all published packages to filter them.
- [ ] `PackageStatus.CANCELLED` is never set by any endpoint, and there is no way to delete a package. Decide: remove the status, or use it for packages a vendor closes for good.
- [ ] Let a vendor delete a draft (`DELETE /api/package/{id}`, `DRAFT` only, same editors as the other endpoints).
- [ ] `difficulty` filter.
- [ ] Duration filter (`minDays`, `maxDays`). A single-day itinerary counts as 1 day.
- [ ] `search` also matches the package's place name.

**Done when** one request fills a page of cards, and all three filters and the search match the design.

## 3. Changing a published departure

A vendor opens a published package at `/treks/{id}` to see its bookings and adjust its departures.

- [ ] **Bug (high priority): changing a departure's group size leaves `availableSeats` as it was.** `PATCH /{id}/schedules/{scheduleId}` with `maxParticipants` 12 → 15 keeps 12 seats available, so 3 seats count as booked that nobody booked; 12 → 10 leaves more seats than the group holds and it can be oversold. Change `availableSeats` by the same amount, in one step with the booked-seats check. Until then the portal doesn't let vendors change the group size.
- [ ] **Cancelling a departure with bookings (high priority).** `PATCH /{id}/schedules/{scheduleId}/cancel` cancels at once: bookings stay confirmed, nobody is refunded or told. Decide the flow (the calendar design says the vendor **requests** a cancellation and staff approve it), then refund and notify. Until then, refuse it with 409 when the departure has pending or confirmed bookings; today only the portal prevents it. `bulk-cancel` too.
- [ ] Refuse changes to a departure that has started, finished or been cancelled. The API accepts them today.

## 4. Figures on the activity page

- [ ] Per departure: the number of unpaid bookings and the revenue so far, on `GET /{id}/schedules`. The portal reads every pending booking to count them, and leaves out the design's "Total amount" column.
- [ ] Trends ("+12% this month") and revenue for the last 30 days, per package. `GET /api/vendor/bookings?packageId=` returns all-time totals only.
- [ ] Team packages: `GET /api/vendor/bookings` covers personal packages only.
