# My Activities (vendor package list) — backend checklist

**Status:** Open. Start with §5 (saving the departure calendar in one request) and the two high priority items in §3. The pages work today in the vendor portal (`/treks`, `/treks/{id}`, `/treks/{id}/departures`), with workarounds these items remove.

**Audience:** Backend team.

**Product context:** [`../../context/package/departure-scheduling.md`](../../context/package/departure-scheduling.md).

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

- [ ] **Bug (high priority): changing a departure's group size leaves `availableSeats` as it was.** `PATCH /{id}/schedules/{scheduleId}` with `maxParticipants` 20 → 22 on a full departure keeps 0 seats left, so the 2 places can never be booked; lowering it can oversell the departure. **Why vendors need it:** guests who won't be split into different groups; as a last resort the vendor raises the group from 20 to 22 or 25 to take them all. The group size is the number of seats on offer:
  - Change `availableSeats` by the same amount as `maxParticipants`, in one transaction and with an increment, so a booking paid at the same moment isn't lost.
  - Raising is always allowed, also when sold out. Lowering only by seats nobody has booked: with 15 of 20 booked, 15 is allowed and 14 is refused (400, as today). 409 if it was booked or changed at the same moment.
  - Tests: 20 → 22 when full leaves 2; 20 → 12 with 12 booked leaves 0; 20 → 11 with 12 booked is refused; a price change leaves the seats alone.
  - Portal: ready but switched off. Set `CAN_CHANGE_GROUP_SIZE` in `apps/admin/components/activities/insights/departure-utils.ts` to `true` once this ships.
- [ ] **Cancelling a departure with bookings (high priority).** `PATCH /{id}/schedules/{scheduleId}/cancel` cancels at once: bookings stay confirmed, nobody is refunded or told. Decide the flow (the calendar design says the vendor **requests** a cancellation and staff approve it), then refund and notify. Until then, refuse it with 409 when the departure has pending or confirmed bookings; today only the portal prevents it. `bulk-cancel` too.
- [ ] Refuse changes to a departure that has started, finished or been cancelled. The API accepts them today.

## 4. Figures on the activity page

- [ ] Per departure: the number of unpaid bookings and the revenue so far, on `GET /{id}/schedules`. The portal reads every pending booking to count them, and leaves out the design's "Total amount" column.
- [ ] Trends ("+12% this month") and revenue for the last 30 days, per package. `GET /api/vendor/bookings?packageId=` returns all-time totals only.
- [ ] Team packages: `GET /api/vendor/bookings` covers personal packages only.

## 5. Saving the departure calendar in one request (high priority)

**How the calendar works.** A vendor with 30 saved dates can change the price of some, pick 20 new ones, and press **Save** once. Adding and editing happen together, in one working copy. Cancelling is a separate action with its own dialog, for one departure or several; nothing else can be done while it is open, and `cancel` and `bulk-cancel` already cover it.

**Today.** Each date is its own request, and a new date needs two (create, then open). That save takes 20 × 2 requests plus one per edited date; 39 new dates took 78 requests and 44 seconds. If one fails halfway, the calendar is partly saved.

- [ ] `PUT /api/package/{id}/schedules`, same editors as the other departure endpoints:

```json
{
  "create": [
    { "startDate": "2027-01-18T00:00:00.000Z", "endDate": "2027-01-19T12:00:00.000Z", "price": 999, "maxParticipants": 20 }
  ],
  "update": [
    { "id": "01a2...", "price": 1200, "maxParticipants": 15 }
  ]
}
```

- [ ] Either list can be empty, not both. At most 366 entries in total (the calendar shows one year). `create` takes the fields of `POST /{id}/schedules` and `update` those of `PATCH /{id}/schedules/{scheduleId}`, with the same rules.
- [ ] **All or nothing:** one transaction. If any entry is invalid, nothing is saved.
- [ ] New departures are saved `OPEN` (with `publishedAt`), as the vendor expects them to be bookable after Save.
- [ ] A departure that is in neither list is left as it is. This endpoint never removes or cancels one.
- [ ] `update` with `maxParticipants` changes `availableSeats` by the same amount and is refused below the seats already booked (§3).
- [ ] Refuse with 409 an entry for a departure that has started or was cancelled, and a new one on a day that already has a live departure of this package. That also makes a retry after a lost response safe. A day whose departure was cancelled can be used again.
- [ ] Errors name every failing entry, so the calendar can mark the dates: `errors: [{ list: "create", index: 3, message: "..." }]`.
- [ ] Returns all of the package's departures, as `GET /{id}/schedules` does, so the calendar needs no second request.
- [ ] Use `createMany` for the new ones. Prisma's interactive transactions stop after 5 seconds by default, and writing 50 departures one by one may take longer.

**Done when** a vendor with 30 departures can edit some, add 20 and save them with one request, and a failure leaves the calendar as it was.
