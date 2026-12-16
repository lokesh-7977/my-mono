# Team accounts — backend checklist

**Status:** Implemented (2026-12-11) except §6 (under-qualified teams) and one optional item, left in [`../../team/team-accounts-checklist.md`](../../team/team-accounts-checklist.md).

**Audience:** Backend team.

**Model:** [`../../../context/team/team-accounts.md`](../../../context/team/team-accounts.md).

---

- [x] **§1 Team packages belong to the team.** Every active member of a package's team may edit it (basics, itinerary, inclusions, schedules, publish, tags, complete); personal packages stay creator-only; ADMIN may edit any. A member who left loses access, creator or not.
- [x] **§1 Re-check the team's level** when a team package is published (403 when the team no longer reaches the trek). A package's trek can't change after creation.
- [x] **§2 Lists per account.** `GET /api/package/my-activities?teamId=` lists that team's packages (403 unless an active member); without `teamId` only the caller's personal packages (no team). `/api/vendor/dashboard` and `/api/vendor/bookings` were already personal-only; teams use `/api/team/{teamId}/dashboard` and `/bookings`.
- [x] **§3 Account switcher.** `GET /api/team/mine`: the caller's active teams with `id`, `name`, `logoUrl`, the caller's `role`, `joinedAt`, and the team's `maxDifficulty` / `highestVendorType` (null without a trek-role member).
- [x] **§4 Membership changes.** `POST /api/team/{teamId}/leave` (the owner gets 409 until they hand over), `DELETE /api/team/{teamId}/members/{userId}` (owner only), `POST /api/team/{teamId}/transfer-ownership` `{ userId }` (owner only; the new owner must be an active member; the old owner stays as a member). Levels are computed from current members, so they follow at once; new packages and publishing a draft are checked. Already published packages are **not** checked yet: "they stay published" was **rejected by product (2026-12-16)**, see [`../../team/team-accounts-checklist.md`](../../team/team-accounts-checklist.md) §6.
- [x] **§5 Team level counts trek roles only.** See the trek access checklist.

## Resolution (backend, 2026-12-11)

No data migration.
