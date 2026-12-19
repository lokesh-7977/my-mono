# Scheduling departures: product decisions

**What this is:** how a vendor puts a package on the calendar, changes it and cancels it, and why. Read it before changing the departure calendar, the booking rules or the schedule endpoints. Started 2026-12-17.

**Related:** [`package-creation.md`](./package-creation.md) (how the package is made), [`../team/team-accounts.md`](../team/team-accounts.md). Where the API differs from this: [`../../checklists/package/my-activities-checklist.md`](../../checklists/done/package/my-activities-checklist.md) §3 and §5.

**Words:** a **departure** is one start date of a package that trekkers can book. The API and the database call it a **schedule** (`PackageSchedule`). **Group size** is `maxParticipants`; **seats left** is `availableSeats`.

---

## 1. What a departure is

- A package says what the trek is; a departure says **when**, at **what price** and for **how many**. Each has its own price and seats.
- The package's estimated price and group size only **prefill** a new departure. Changing them later doesn't touch departures that exist.
- A package can be published without departures: trekkers find it and enquire. Departures make it **bookable**.
- In My Activities a published package is **Active** while it has an upcoming open departure and **Inactive** otherwise. Inactive doesn't mean hidden.

## 2. How vendors work with the calendar

Vendors plan in bulk: 30 dates for a season, then 20 more. Working one date at a time is not acceptable.

| Action | How it works |
|---|---|
| **Add and edit** | One working copy. The vendor picks new dates and changes existing ones **together**, then presses **Save** once. |
| **Cancel** | A separate action with its own dialog and a reason, for **one or several** departures. Nothing can be added or edited while it is open. |

- Save should be one request, and all or nothing (checklist §5). Until that exists, the portal sends each date separately, five at a time, and a failed save keeps what was already saved.
- New departures open for booking as soon as they are saved. There is no separate "open" step for the vendor.
- The vendor can select several dates and set their price and group size in one go.
- One departure per package per day.
- Dates can be picked from tomorrow to a year ahead.

## 3. Group size can change after saving

**Vendors must be able to change the group size of a saved departure**, also when it has bookings or is sold out.

**Why:** some guests don't want to be split into different groups. As a last resort the vendor takes them all on one departure and raises the group from 20 to 22 or 25.

**Rules** (decided 2026-12-17)

- The group size **is** the number of seats on offer. The seats left follow from it: group size − booked seats.
- **Raise it any time.** 20 → 22 on a full departure leaves 2 seats, and it can be booked again.
- **Lower it only by seats nobody has booked.** With 15 of 20 booked it can go down to 15, not 14. Lowering has little real use; the rule only keeps it safe.
- Existing bookings are never affected.

**Not built in the API yet** (checklist §3): it changes the group size but not the seats left. Until then the portal keeps the group size of saved departures locked (`CAN_CHANGE_GROUP_SIZE`).

## 4. Price

- One price per person, or separate adult and child prices. If a departure has both, bookings are charged the single price. Saving a price clears the other kind.
- A new price applies to **new bookings only**.
- **Child prices on the calendar** (2026-12-17) follow the package's Pricing step ([`package-creation.md`](./package-creation.md) §4):
  - **How children pay is decided once, for the trek.** The calendar shows amounts, it doesn't ask again.
  - Different prices: every new date shows an adult and a child price, filled in from the trek.
  - Children join for free: the adult price, with a note.
  - Adults only, or one price for everyone: one price, nothing about children.
  - A **"Children pay the same price"** box, unticked by default, makes a single date an exception with one price. Dates saved with one price show it ticked.
  - **For now** the API doesn't store the Pricing step's choices ([`package-create-checklist.md`](../../checklists/package/package-create-checklist.md) §13), so the saved dates tell: once any of them has a child price, new dates start with the latest one and the box unticked. Before that, new dates have one price and the box ticked; unticking it adds a child price. A free child (0) needs that update too. The calendar follows the Pricing step by itself once the API returns `participants` (`childPricingOf` in `schedule-utils.ts`).
- Trekkers pay exactly the price entered. No platform fee is added today.

## 5. Seats and bookings

- A seat is taken when a booking is **paid**, not when it is made. An unpaid booking holds no seat.
- Trekkers can book while the departure is open, hasn't started, has seats left, and is inside its booking dates if it has any. The portal sets no booking dates, so booking stays open until the start.

| The vendor sees | Meaning |
|---|---|
| New | Picked but not saved, or saved and never opened for booking |
| Available | Open for booking |
| Sold out | No seats left |
| Closed | The booking end date has passed |
| Cancelled | Cancelled by the vendor or by Scoutripper |
| Completed | The end date has passed |

## 6. Cancelling

- A departure **nobody has booked** (no paid and no unpaid booking) is cancelled at once, with a reason of at least 5 characters. It can't be undone.
- A departure **with bookings** is cancelled in two steps: the vendor **asks** with a reason, and staff approve or decline. While they decide, it takes no bookings or payments. Approval refunds every payment in full and emails the trekkers. (API since 2026-12-19; the portal has no button for it yet.)
- A team that loses its qualified guide has a deadline to find another; after it, the departure is cancelled and refunded in the same way ([team accounts](../team/team-accounts.md) §3).

## 7. Dates and time zones

A departure is a whole day, not a moment. The calendar stores the start at **00:00 UTC** of the picked day and the end at **12:00 UTC** of the last day (start + trek days − 1). Both fall on the same date in India and in UTC, so the website and the portal show the day the vendor picked. Don't store local midnight: in India that is the previous day in UTC.

The end date is worked out once, when the departure is saved. Adding or removing itinerary days later doesn't move departures that exist.

## 8. Open questions

- [ ] **Extra seats for a particular group.** Raising 20 to 22 puts the 2 seats on public sale, so a stranger could book them first. Do vendors need to hold seats for a guest?
- [ ] **Itinerary changes after booking.** Should the number of days lock once a departure is booked?
- [ ] **Last-minute booking.** Should booking close some days before the start?
- [ ] **Platform fee.** The old calendar said "Includes 5% platform fee automatically", but nothing charges it. Is there a fee, and who pays it?

## 9. Where it lives

| What | Where |
|---|---|
| Calendar (`/treks/{id}/departures`) | `apps/admin/components/trek/trek-edit/` |
| Its rules: dates, what needs saving, what is missing | `schedule-utils.ts` in that folder |
| Departures on the package's page (`/treks/{id}`) | `apps/admin/components/activities/insights/` |
| Who can cancel | `cancelBlocker` in `departure-utils.ts` there |
| Saving, cancelling | `useSaveDepartures`, `useCancelDepartures` in `apps/admin/api/package/package.services.ts` |
| API rules | schedule services in `apps/api/src/services/package.service.ts`; booking rules in `booking.service.ts`; seats taken in `payment.repository.ts` |

When a rule here changes, update this file with the code.
