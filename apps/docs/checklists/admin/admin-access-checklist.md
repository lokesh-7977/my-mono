# Admin portal access — backend checklist

**Status:** Open (§8 shipped 2026-12-11 except the team logo). Only what is left; the implemented part and its Resolution are in [`../done/admin/admin-access-checklist.md`](../done/admin/admin-access-checklist.md).

**Audience:** Backend team.

**Scope:** what the API needs so `apps/admin` (the vendor and staff portal) can call it with the same login as `apps/web`. Section 1 is done. Section 2 blocks vendor API work from admin. Sections 3, 5, 6 and 7 are login and session fixes; 5 and 7 can log users out or keep them logged in by mistake. Section 4 is a data correctness fix for the admin trek screens. Section 8 is the team logo, the last image field without an upload check.

---

## 1. CORS: allow the admin origin

**Problem.** `apps/api/src/app.ts` allows a single origin:

```ts
cors({ origin: config.WEB_ORIGIN, credentials: true })
```

`WEB_ORIGIN` is `http://localhost:3002`, so the browser blocks every request from the admin app, including public endpoints.

- [ ] Add the production admin origin to the deployment env.

**Done when** `fetch("http://localhost:4000/api/master-trek/public", { credentials: "include" })` from a page on `localhost:3001` succeeds.

## 3. Share the login across web and admin in production

**Problem.** The refresh cookie is set without a `Domain`, so it belongs to the exact host that set it. On `localhost` this already works (cookies ignore ports). In production, with web on `scoutripper.com` and admin on `admin.scoutripper.com`, each app would need its own login.

- [ ] Confirm with product that web and admin will both live under `scoutripper.com`. If admin gets a different domain, shared login is not possible and admin needs its own sign-in.

**Done when** logging in on `scoutripper.com` and then opening `admin.scoutripper.com` shows the user as logged in, and logging out on either logs out both.

## 4. Master trek lists ignore trek status

**Problem.** `MasterTrek.status` is `DRAFT | ACTIVE | INACTIVE | ARCHIVED`, but none of the list queries in `apps/api/src/repositories/master-trek.repository.ts` filter on it. `getAllMasterTreksVendor` (line 221) and `getAllMasterTreksAdmin` (line 197) are the same query.

- [ ] Decide whether the vendor list should also respect the vendor's own limits (for example a maximum difficulty by vendor type), or whether `GET /api/package/creation-contexts` stays the only place for that.

## 8. Team logo as a media id

Every other image field takes media ids now (see [`../done/admin/admin-access-checklist.md`](../done/admin/admin-access-checklist.md), §8). `POST`/`PATCH /api/team` still take `logoUrl` as any URL, with no upload check.

- [ ] Decide the logo's upload `purpose` (`ICON`, or a new `TEAM_LOGO`), then accept `logoMediaId` like the other fields (a confirmed upload of the caller with that purpose; owners may keep the current logo).
