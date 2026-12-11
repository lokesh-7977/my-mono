# Team accounts — backend checklist

**Status:** Open (2026-12-11).

**Audience:** Backend team.

**Scope:** what the API needs so a vendor can act as themselves or as a team, as described in [`../../context/team/team-accounts.md`](../../context/team/team-accounts.md). Teams, membership, invitations, `Package.teamId` and team levels (best member) already exist; this lists where the API differs from that model.

**Related:** [`../package/trek-access-checklist.md`](../package/trek-access-checklist.md) §1 (a team's level must count only trek-role members).

---

## 1. Team packages belong to the team

Package editing checks `existingPackage.createdByUserId !== userId` (`apps/api/src/services/package.service.ts`, basics, itinerary, inclusions, schedules, publish…), so only the member who created a team package can edit it.

- [ ] For a package with `teamId`, allow **every active member** of the team to edit it (decided 2026-12-11), instead of only the creator. Personal packages stay creator-only.
- [ ] Re-check the team's level when a team package is published or its trek changes.

## 2. Lists per account

`GET /api/package/my-activities` (`findVendorPackages`) filters by `createdByUserId` only, so a vendor's personal list mixes in the team packages they created, and team packages created by other members are missing.

- [ ] Add an account scope, for example `?teamId=` (team account: packages with that `teamId`, caller must be a member) and no `teamId` (personal account: `createdByUserId = caller` **and** `teamId = null`).
- [ ] Same scope for other per-vendor lists (bookings, dashboard stats) where they exist outside `/team/{teamId}/…`.

## 3. Account switcher

The admin's avatar menu needs the vendor's accounts.

- [ ] `GET /api/team/mine`: the teams the caller is an active member of, with `id`, `name`, `logoUrl`, the caller's team role (`OWNER` / `MEMBER`) and the team's trek level (`maxDifficulty`). (`GET /api/package/creation-contexts` returns similar data, but only for approved vendors and shaped for package creation.)
- [ ] Optional: remember the active account server-side (for example on the session), if it should follow the vendor across devices. Otherwise the admin keeps it locally.

## 4. Membership changes

- [ ] Leave a team (member) and remove a member (owner). There are no endpoints for either today.
- [ ] Recalculate the team's level when a member leaves or is removed, and apply the product decision for published packages above the new level (context doc, open question 2).
- [ ] An owner can't leave without handing over ownership (or the team is closed).

## 5. Team level counts trek roles only

- [ ] Covered in [`../package/trek-access-checklist.md`](../package/trek-access-checklist.md) §1: experience-role members must not raise a team's trek level.

**Done when** a Local Trail Guide in a team with a Mountaineer can create a Pro trek package from the team account (owned by the team and editable by every active member), can't from their personal account, and each account's package list shows only its own packages.
