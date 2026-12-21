# Admin portal access — backend checklist

**Status:** Implemented (2026-12-10, 2026-12-11 and 2026-12-19) except the items moved to [`../../admin/admin-access-checklist.md`](../../admin/admin-access-checklist.md).

**Audience:** Backend team.

**Scope:** what the API needs so `apps/admin` (the vendor and staff portal) can call it with the same login as `apps/web`. Section 1 is done. Section 2 blocks vendor API work from admin. Sections 3, 5, 6 and 7 are login and session fixes; 5 and 7 can log users out or keep them logged in by mistake. Section 4 is a data correctness fix for the admin trek screens. Section 8 stops image fields accepting third-party or unconfirmed URLs.

---

## 0. Background

- There is one account per person and one login (Google). The API sets an httpOnly `refreshToken` cookie (`setRefreshTokenCookie` in `apps/api/src/helper/jwt.helper.ts`); each app exchanges it for a short-lived access token (`/api/auth/session`, `/api/auth/refresh`) and sends `Authorization: Bearer <token>`.
- Roles: `USER`, `VENDOR`, `ADMIN`. A user becomes a vendor through onboarding (`/api/onboarding/*`, any logged-in user) and admin approval (`PATCH /api/admin/vendors/{userId}/approve`, which sets `user.role = "VENDOR"`).
- `apps/admin` runs on `http://localhost:3001`, `apps/web` on `http://localhost:3002`, the API on `http://localhost:4000`.

## 1. CORS: allow the admin origin — done (2026-12-08, frontend team)

**Problem.** `apps/api/src/app.ts` allows a single origin:

```ts
cors({ origin: config.WEB_ORIGIN, credentials: true })
```

`WEB_ORIGIN` is `http://localhost:3002`, so the browser blocks every request from the admin app, including public endpoints.

- [x] Add `ADMIN_ORIGIN` to the env schema in `apps/api/src/config/index.ts` (default `http://localhost:3001`) and to `apps/api/.env` / `.env.example`.
- [x] Pass both to CORS: `origin: [config.WEB_ORIGIN, config.ADMIN_ORIGIN]`. Keep `credentials: true` so the refresh cookie is sent.

**Done when** `fetch("http://localhost:4000/api/master-trek/public", { credentials: "include" })` from a page on `localhost:3001` succeeds.

## 2. Tokens must carry the user's current role (blocking)

**Problem.** When a token is renewed, the API copies the role from the **old refresh token** instead of reading it from the database. In `apps/api/src/services/auth.service.ts`:

- `refresh()` (from line 146) takes `role` from the refresh-token payload and signs both the new refresh token and the new access token with it.
- `verifySession()` (from line 278) does the same for the access token, although it loads the user a few lines earlier and returns `user.role` in the response body.

**Effect.**

- A vendor approved after logging in keeps receiving `USER` tokens until they log out and back in. Every vendor endpoint (`GET /master-trek/vendor`, `POST /package`, schedules) returns 403 for them, while the response body says `VENDOR`.
- A vendor who is demoted or blocked keeps vendor access until the session expires (`REFRESH_TOKEN_EXPIRY`, default 7 days).

**Fix.**

- [x] In `refresh()`: load the user (it already checks the session) and sign both tokens with `user.role`.
- [x] In `verifySession()`: sign the access token with `user.role` instead of the payload's `role`.
- [x] Optionally reject renewal when the user is deleted or blocked (`verifySession` already checks `isDeleted`).
- [x] Test: log in as a USER, approve them as a vendor, call `/api/auth/refresh`, and check that the new access token's role is `VENDOR` and `GET /api/master-trek/vendor` returns 200.

## 3. Share the login across web and admin in production

**Problem.** The refresh cookie is set without a `Domain`, so it belongs to the exact host that set it. On `localhost` this already works (cookies ignore ports). In production, with web on `scoutripper.com` and admin on `admin.scoutripper.com`, each app would need its own login.

- [x] Add an optional `COOKIE_DOMAIN` env value (for example `.scoutripper.com`, unset locally).
- [x] Pass `domain: config.COOKIE_DOMAIN` in `setRefreshTokenCookie`, and the same `domain` in `clearRefreshTokenCookie`, or logout will not clear it.

**Done when** logging in on `scoutripper.com` and then opening `admin.scoutripper.com` shows the user as logged in, and logging out on either logs out both.

## 4. Master trek lists ignore trek status

**Problem.** `MasterTrek.status` is `DRAFT | ACTIVE | INACTIVE | ARCHIVED`, but none of the list queries in `apps/api/src/repositories/master-trek.repository.ts` filter on it. `getAllMasterTreksVendor` (line 221) and `getAllMasterTreksAdmin` (line 197) are the same query.

- [x] `GET /api/master-trek/public` (and `/public/slug/{slug}`, `/public/{id}`, featured, popular): return only `ACTIVE` treks.
- [x] `GET /api/master-trek/vendor`: return only treks a vendor can build a package on (`ACTIVE`), or accept a `status` filter. The admin "Select a Trek" screen shows "Active / Inactive" counts; say which statuses those mean and return the counts (or a `status` filter plus `total`).
- [x] `GET /api/master-trek` (admin): accept an optional `?status=` filter. Staff still see every status by default.
- [x] The vendor list does not filter by the vendor's level: the trek picker shows harder treks as **Locked**, so it needs them. `GET /api/package/creation-contexts` stays the place for the level ([trek access rules](../../../context/package/trek-access-rules.md) §4).

## 5. Logout fails once the access token has expired

**Problem.** `POST /api/auth/logout` runs `authMiddleware` (`apps/api/src/routes/auth.route.ts`), so it needs a valid access token (15 minutes, `ACCESS_TOKEN_EXPIRY`). A page left open longer than that sends an expired token: the API answers 401, the session is not revoked and the `refreshToken` cookie is not cleared. The app shows the user as logged out, but the next page load logs them back in, on web and admin alike.

- [x] Let logout identify the session from the `refreshToken` cookie (as `/auth/refresh` and `/auth/session` do), with or without a valid access token.
- [x] Always clear the cookie in the response, even when the session is already revoked or not found (today a missing session returns 404 before the cookie is cleared).

**Done when** logging out 20 minutes after loading a page clears the cookie, and a reload stays logged out.

## 6. Google login response lacks id and role

**Problem.** `POST /api/auth/google` returns `{ name, email, avatarUrl, accessToken }` (`googleLogin` in `apps/api/src/controllers/auth.controller.ts`), although the service already has `id` and `role`. `/auth/session` and `/auth/refresh` return the full user. The admin app needs the role to route users (onboarding vs dashboard), so it calls `/auth/session` again after every Google sign-in.

- [x] Return the same user shape as `/auth/session`: `{ user: { id, name, email, role, avatarUrl }, accessToken }`, or add `id` and `role` to the current flat shape. Tell the frontend which, since `apps/web` reads the flat shape today.

## 7. Refresh token rotation can log users out when two apps or tabs refresh together

**Problem.** `POST /api/auth/refresh` issues a new refresh token and stores only its hash (`refresh()` in `apps/api/src/services/auth.service.ts`). The old token then fails `argon2.verify` with "Invalid refresh token". Web and admin share one cookie, so if two tabs or apps refresh at about the same moment, the second request carries the already-replaced token and gets a 401, and the user is logged out.

- [x] Accept the previous refresh token for a short grace period after rotation (for example 30 seconds), returning the current session instead of failing; or stop rotating on every refresh and rotate only when the token is close to expiry.
- [x] Keep `/auth/session` non-rotating; the frontend uses it on every page load for this reason.

## 8. Image fields accept any URL instead of our uploads

**Problem.** Fields that should hold a file uploaded through `/api/upload` take any string that looks like a URL (`z.string().url()`), so a third-party link (a Google Images URL, another site's hotlink) or another user's upload is accepted and stored. Nothing checks that the upload was confirmed, and the stored text is not linked to the `Media` row, so replaced or abandoned uploads cannot be found and cleaned up.

The proof already exists: every upload has a `Media` row (`ownerId`, `purpose`, `url`, `status`), and `POST /api/upload/{mediaId}/confirm` sets `status = UPLOADED` only after checking the object exists in R2 with the declared size (`apps/api/src/services/upload.service.ts`).

Fields affected (`apps/api/src/validators/`):

| Endpoint | Field | Expected `purpose` |
|---|---|---|
| `PATCH /api/onboarding/profile` | `avatarUrl` | `AVATAR` |
| `POST /api/onboarding/experiences` | `imageUrls[]` | `EXPERIENCE_PROOF` |
| `POST /api/onboarding/certifications` | `certificateUrl` | `CERTIFICATE` |
| Package basics / itinerary (`package.validator.ts`) | `galleryImages[]`, `imageUrls[]` | `PACKAGE_GALLERY`, `ITINERARY_IMAGE` |
| Reviews (`review.validator.ts`) | `imageUrls[]` | `REVIEW_IMAGE` |
| Team (`team.validator.ts`) | `logoUrl` | decide (`ICON`?) |
| Master trek and location (admin only) | `coverImageUrl`, `galleryImages[]`, `imageUrls[]`, `iconUrl`, `heroImageUrl` | `TREK_COVER`, `TREK_GALLERY`, `ICON`; lower priority, staff only |

**Fix (recommended): accept media ids, not URLs.**

**If URLs stay for now:** reject any URL that does not start with `R2_PUBLIC_URL`, then look up the `Media` row by `url` and apply the same owner, purpose and status checks. A prefix check alone keeps out third-party links but still accepts another user's upload or an unconfirmed one.

**Frontend today:** uses the existing flow (presign → upload to R2 → confirm → send the returned `url`). Switching to ids is a small change in the upload helper once this ships.

## 9. Frontend plan

1. Admin auth: done on the frontend (shared session via `/auth/session`, `/login` with Google, login required for every page). `http://localhost:3001` is an Authorized JavaScript origin on the Google OAuth client.
2. Onboarding: wire `/api/onboarding/*` (needs a login only). Images go through `/api/upload` and are sent as URLs until section 8 ships.
3. Vendor screens: Select a Trek (`/master-trek/vendor`), the create-package steps, schedules, dashboard. These need section 2.

## Resolution (backend, 2026-12-10)

- **§2** `refresh()` and `verifySession()` now load the user and sign every token with `user.role`. Renewal is refused (401 "Account is disabled") when the user is deleted or not `ACTIVE`. Covered by `apps/api/src/services/auth-session.test.ts`.
- **§3** `COOKIE_DOMAIN` (optional) is passed to both `setRefreshTokenCookie` and `clearRefreshTokenCookie`. Leave it unset locally; set `.scoutripper.com` in production once product confirms both apps live under that domain (still open above).
- **§4** Public list, by-slug, by-id, featured and popular return only `ACTIVE` treks. `GET /master-trek/vendor` lists only `ACTIVE` treks and returns `counts: { active, inactive }`: **Active** = `ACTIVE` (a vendor can build on it), **Inactive** = `INACTIVE` (paused by staff); `DRAFT` and `ARCHIVED` are never shown to vendors. `GET /master-trek` (admin) accepts `?status=DRAFT|ACTIVE|INACTIVE|ARCHIVED` and returns `counts` for every status, computed with the same `search`. The vendor-limits question stays open.
- **§5** `POST /auth/logout` no longer requires a valid access token. It revokes the session from the `refreshToken` cookie (or the access token's session when the cookie is unusable), always clears the cookie, and always answers 200, even when the session is already gone.
- **§6** The flat shape is kept and gains `id` and `role`: `{ id, name, email, role, avatarUrl, accessToken }`. `apps/web` keeps working unchanged.
- **§7** A rotated refresh token stays valid for 30 seconds (`REFRESH_GRACE_MS`). A request inside the window gets a new access token and **no** `Set-Cookie`, since the racing request already set the newest cookie. The rotation itself only applies if the stored hash is still the one verified, so two concurrent rotations cannot both win. `/auth/session` stays non-rotating. Needs `prisma db push` (new `Session.previousRefreshTokenHash`, `Session.rotatedAt`).
- **§8** Implemented the "if URLs stay for now" variant (`services/media-ownership.service.ts`): a new URL must start with `R2_PUBLIC_URL` and match a `Media` row owned by the caller, with the field's `purpose` and status `UPLOADED`; values already stored on the entity are accepted unchanged. Applied to: onboarding `avatarUrl` (current avatar, e.g. the Google picture, is allowed), experience `imageUrls`, certification `certificateUrl`, package `galleryImages` (photos already on the package or its master trek allowed), and review `imageUrls`. **Not yet:** itinerary `imageUrls`, team `logoUrl` (purpose undecided), staff-only trek and location images, media-id fields, and attaching media for cleanup.

---

## §8 Image fields as media ids (shipped 2026-12-11)

- [x] **Vendor fields** take media ids next to the URL fields (not both in one request; URLs still accepted during the transition and checked against the caller's uploads): onboarding `avatarMediaId`, experience `imageMediaIds[]`, `certificateMediaId`; package `galleryMediaIds[]` and itinerary day `imageMediaIds[]`; review `imageMediaIds[]` (`POST`/`PATCH`). Each id must be a confirmed (`UPLOADED`) upload of the caller with the field's purpose, or media already on the record (packages also accept their master trek's photos and route day photos). The stored URL comes from the `Media` row.
- [x] **Staff fields** (master trek and location, ADMIN only) take ids of confirmed uploads by **any admin**: `coverImageMediaId` (`TREK_COVER`/`TREK_GALLERY`), `galleryMediaIds[]` (`TREK_GALLERY`/`TREK_COVER`), route day `imageMediaIds[]` (`TREK_GALLERY`/`ITINERARY_IMAGE`), activity `iconMediaId` (`ICON`), location `heroImageMediaId` (`TREK_COVER`/`TREK_GALLERY`). An id replaces its URL field when both are sent. A new trek needs a cover from `coverImageUrl` or `coverImageMediaId`.
Left open in [`../../admin/admin-access-checklist.md`](../../admin/admin-access-checklist.md) §8: the team logo (purpose decision), and a relation to `Media` with a cleanup job (optional).

**Frontend:** send the `mediaId` returned by `POST /api/upload` (after `/confirm`) instead of the URL.

## Shipped by 2026-12-19 (moved from the open checklist on 2026-12-21)

### 3. Share the login across web and admin in production

- [x] The API is ready: set `COOKIE_DOMAIN=".scoutripper.com"` in production.

### 8. Team logo as a media id, and media cleanup

Every other image field takes media ids now (see [`../done/admin/admin-access-checklist.md`](../done/admin/admin-access-checklist.md), §8). `POST`/`PATCH /api/team` still take `logoUrl` as any URL, with no upload check.

- [x] Decide the logo's upload `purpose` (`ICON`, or a new `TEAM_LOGO`), then accept `logoMediaId` like the other fields (a confirmed upload of the caller with that purpose; owners may keep the current logo).
- [x] Optional cleanup (2026-12-19): `pnpm --filter api media:cleanup [--days=30] [--apply]` deletes uploads older than 30 days that no record uses. A dry run unless `--apply`. It compares every image field in the Prisma schema with the uploads instead of storing a relation, so nothing has to be kept in sync. Review the dry run before the first `--apply`: deleted files can't be restored.
