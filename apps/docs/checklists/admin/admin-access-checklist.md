# Admin portal access — backend checklist

**Status:** Open (§8 shipped 2026-12-11 except the team logo). Only what is left; the implemented part and its Resolution are in [`../done/admin/admin-access-checklist.md`](../done/admin/admin-access-checklist.md).

**Audience:** Backend team.

**Scope:** what is left for `apps/admin` (the vendor and staff portal) to call the API with the same login as `apps/web`: the production origin (§1), the shared login domain (§3), and the team logo and media cleanup (§8).

---

## 1. CORS: allow the admin origin

The API allows the admin origin; only the production value is missing.

- [ ] Add the production admin origin to the deployment env.

## 3. Share the login across web and admin in production

**Problem.** The refresh cookie is set without a `Domain`, so it belongs to the exact host that set it. On `localhost` this already works (cookies ignore ports). In production, with web on `scoutripper.com` and admin on `admin.scoutripper.com`, each app would need its own login.

- [ ] Confirm with product that web and admin will both live under `scoutripper.com`. If admin gets a different domain, shared login is not possible and admin needs its own sign-in.

**Done when** logging in on `scoutripper.com` and then opening `admin.scoutripper.com` shows the user as logged in, and logging out on either logs out both.

## 8. Team logo as a media id, and media cleanup

Every other image field takes media ids now (see [`../done/admin/admin-access-checklist.md`](../done/admin/admin-access-checklist.md), §8). `POST`/`PATCH /api/team` still take `logoUrl` as any URL, with no upload check.

- [ ] Decide the logo's upload `purpose` (`ICON`, or a new `TEAM_LOGO`), then accept `logoMediaId` like the other fields (a confirmed upload of the caller with that purpose; owners may keep the current logo).
- [ ] Optional: store a relation to `Media` on each record and mark media as attached, so a cleanup job can delete uploads that were never used or were replaced.
