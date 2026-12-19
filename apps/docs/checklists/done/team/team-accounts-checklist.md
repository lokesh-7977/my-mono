# Team accounts — backend checklist

**Status:** Implemented (2026-12-11; §6 and the remembered account on 2026-12-19).

**Audience:** Backend team.

**Model:** [`../../../context/team/team-accounts.md`](../../../context/team/team-accounts.md).

---

- [x] **§1 Team packages belong to the team.** Every active member of a package's team may edit it (basics, itinerary, inclusions, schedules, publish, tags, complete); personal packages stay creator-only; ADMIN may edit any. A member who left loses access, creator or not.
- [x] **§1 Re-check the team's level** when a team package is published (403 when the team no longer reaches the trek). A package's trek can't change after creation.
- [x] **§2 Lists per account.** `GET /api/package/my-activities?teamId=` lists that team's packages (403 unless an active member); without `teamId` only the caller's personal packages (no team). `/api/vendor/dashboard` and `/api/vendor/bookings` were already personal-only; teams use `/api/team/{teamId}/dashboard` and `/bookings`.
- [x] **§3 Account switcher.** `GET /api/team/mine`: the caller's active teams with `id`, `name`, `logoUrl`, the caller's `role`, `joinedAt`, and the team's `maxDifficulty` / `highestVendorType` (null without a trek-role member).
- [x] **§4 Membership changes.** `POST /api/team/{teamId}/leave` (the owner gets 409 until they hand over), `DELETE /api/team/{teamId}/members/{userId}` (owner only), `POST /api/team/{teamId}/transfer-ownership` `{ userId }` (owner only; the new owner must be an active member; the old owner stays as a member). Levels are computed from current members, so they follow at once; new packages and publishing a draft are checked. Already published packages are checked too since 2026-12-19, see §6 below.
- [x] **§5 Team level counts trek roles only.** See the trek access checklist.

## Resolution (backend, 2026-12-11)

No data migration.

## 6. Under-qualified teams (shipped 2026-12-19)

Replaces "published packages above the new level stay published" (rejected 2026-12-16: trekker safety).

- [x] Booking, paying, and creating or opening departures check the team's **current** level. Packages it still qualifies for are not affected, and everything reopens by itself when a qualified member joins or has a trek role approved.
- [x] **Shown everywhere.** Every public list, the package page, My Activities and the profiles return `takingBookings` and `bookingBlockReason` ("Needs a Mountaineer"). The package stays visible.
- [x] **Warn first.** `GET /api/team/{teamId}/members/{userId}/removal-impact` previews; leaving and removing return `affectedPackages`, and the owner and staff are emailed.
- [x] **Booked departures.** The team gets **7 days** to find a qualified member (`TEAM_RECOVERY_DAYS`), always ending at least **24 hours before the start** (`TEAM_RECOVERY_BUFFER_HOURS`); when less time is left, half of it. `recoveryDeadline` is on `GET /api/package/{id}/schedules`. After it, the departure is cancelled, every payment is refunded in full and the trekkers, owner and staff are emailed.
- [x] A trek without a difficulty never starts a deadline: there is nothing to measure the team against.

A background job does this every 10 minutes in production (`JOBS_INTERVAL_MINUTES`); it is off in development. `pnpm --filter api jobs:run` runs it once.

## 3. Account switcher (shipped 2026-12-19)

- [x] `GET` and `PUT /api/team/active-account { teamId | null }`. Stored on the **user**, so it follows the vendor across devices. A team the vendor has left counts as the personal account. It only remembers the choice: lists and edits keep taking `teamId` and check membership.

**Decision log**

| Date | Decision |
|---|---|
| 2026-12-11 | Backend: published packages stay published when the level drops. **Rejected** |
| 2026-12-16 | Product: an under-qualified team takes no new bookings, payments or departures for that trek until it qualifies again |
| 2026-12-16 | Product: the paused package stays visible, marked "Not taking bookings" |
| 2026-12-16 | Product: existing bookings get a fixed time for the team to find a qualified member, then cancellation with a full refund |
| 2026-12-16 | Product: a package created by an admin belongs to that admin |
| 2026-12-19 | Backend default, product may change it: 7 days, at least 24 hours before the start |

Needs `prisma db push`.
