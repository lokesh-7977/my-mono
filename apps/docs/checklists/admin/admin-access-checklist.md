# Admin portal access — backend checklist

**Status:** Open.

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
- [ ] Add the production admin origin to the deployment env.

**Done when** `fetch("http://localhost:4000/api/master-trek/public", { credentials: "include" })` from a page on `localhost:3001` succeeds.

## 2. Tokens must carry the user's current role (blocking)

**Problem.** When a token is renewed, the API copies the role from the **old refresh token** instead of reading it from the database. In `apps/api/src/services/auth.service.ts`:

- `refresh()` (from line 146) takes `role` from the refresh-token payload and signs both the new refresh token and the new access token with it.
- `verifySession()` (from line 278) does the same for the access token, although it loads the user a few lines earlier and returns `user.role` in the response body.

**Effect.**

- A vendor approved after logging in keeps receiving `USER` tokens until they log out and back in. Every vendor endpoint (`GET /master-trek/vendor`, `POST /package`, schedules) returns 403 for them, while the response body says `VENDOR`.
- A vendor who is demoted or blocked keeps vendor access until the session expires (`REFRESH_TOKEN_EXPIRY`, default 7 days).

**Fix.**

- [ ] In `refresh()`: load the user (it already checks the session) and sign both tokens with `user.role`.
- [ ] In `verifySession()`: sign the access token with `user.role` instead of the payload's `role`.
- [ ] Optionally reject renewal when the user is deleted or blocked (`verifySession` already checks `isDeleted`).
- [ ] Test: log in as a USER, approve them as a vendor, call `/api/auth/refresh`, and check that the new access token's role is `VENDOR` and `GET /api/master-trek/vendor` returns 200.

## 3. Share the login across web and admin in production

**Problem.** The refresh cookie is set without a `Domain`, so it belongs to the exact host that set it. On `localhost` this already works (cookies ignore ports). In production, with web on `scoutripper.com` and admin on `admin.scoutripper.com`, each app would need its own login.

- [ ] Add an optional `COOKIE_DOMAIN` env value (for example `.scoutripper.com`, unset locally).
- [ ] Pass `domain: config.COOKIE_DOMAIN` in `setRefreshTokenCookie`, and the same `domain` in `clearRefreshTokenCookie`, or logout will not clear it.
- [ ] Confirm with product that web and admin will both live under `scoutripper.com`. If admin gets a different domain, shared login is not possible and admin needs its own sign-in.

**Done when** logging in on `scoutripper.com` and then opening `admin.scoutripper.com` shows the user as logged in, and logging out on either logs out both.

## 4. Master trek lists ignore trek status

**Problem.** `MasterTrek.status` is `DRAFT | ACTIVE | INACTIVE | ARCHIVED`, but none of the list queries in `apps/api/src/repositories/master-trek.repository.ts` filter on it. `getAllMasterTreksVendor` (line 221) and `getAllMasterTreksAdmin` (line 197) are the same query.

- [ ] `GET /api/master-trek/public` (and `/public/slug/{slug}`, `/public/{id}`, featured, popular): return only `ACTIVE` treks.
- [ ] `GET /api/master-trek/vendor`: return only treks a vendor can build a package on (`ACTIVE`), or accept a `status` filter. The admin "Select a Trek" screen shows "Active / Inactive" counts; say which statuses those mean and return the counts (or a `status` filter plus `total`).
- [ ] `GET /api/master-trek` (admin): accept an optional `?status=` filter. Staff still see every status by default.
- [ ] Decide whether the vendor list should also respect the vendor's own limits (for example a maximum difficulty by vendor type), or whether `GET /api/package/creation-contexts` stays the only place for that.

## 5. Logout fails once the access token has expired

**Problem.** `POST /api/auth/logout` runs `authMiddleware` (`apps/api/src/routes/auth.route.ts`), so it needs a valid access token (15 minutes, `ACCESS_TOKEN_EXPIRY`). A page left open longer than that sends an expired token: the API answers 401, the session is not revoked and the `refreshToken` cookie is not cleared. The app shows the user as logged out, but the next page load logs them back in, on web and admin alike.

- [ ] Let logout identify the session from the `refreshToken` cookie (as `/auth/refresh` and `/auth/session` do), with or without a valid access token.
- [ ] Always clear the cookie in the response, even when the session is already revoked or not found (today a missing session returns 404 before the cookie is cleared).

**Done when** logging out 20 minutes after loading a page clears the cookie, and a reload stays logged out.

## 6. Google login response lacks id and role

**Problem.** `POST /api/auth/google` returns `{ name, email, avatarUrl, accessToken }` (`googleLogin` in `apps/api/src/controllers/auth.controller.ts`), although the service already has `id` and `role`. `/auth/session` and `/auth/refresh` return the full user. The admin app needs the role to route users (onboarding vs dashboard), so it calls `/auth/session` again after every Google sign-in.

- [ ] Return the same user shape as `/auth/session`: `{ user: { id, name, email, role, avatarUrl }, accessToken }`, or add `id` and `role` to the current flat shape. Tell the frontend which, since `apps/web` reads the flat shape today.

## 7. Refresh token rotation can log users out when two apps or tabs refresh together

**Problem.** `POST /api/auth/refresh` issues a new refresh token and stores only its hash (`refresh()` in `apps/api/src/services/auth.service.ts`). The old token then fails `argon2.verify` with "Invalid refresh token". Web and admin share one cookie, so if two tabs or apps refresh at about the same moment, the second request carries the already-replaced token and gets a 401, and the user is logged out.

- [ ] Accept the previous refresh token for a short grace period after rotation (for example 30 seconds), returning the current session instead of failing; or stop rotating on every refresh and rotate only when the token is close to expiry.
- [ ] Keep `/auth/session` non-rotating; the frontend uses it on every page load for this reason.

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

- [ ] Replace each URL field with a media id field (for example `avatarMediaId`, `experienceMediaIds[]`, `certificateMediaId`), or accept both during a transition.
- [ ] For each id, load the `Media` row and reject (400) unless `ownerId` is the caller, `purpose` matches the field (table above) and `status` is `UPLOADED`. Staff-only endpoints may allow media owned by any admin.
- [ ] Store the row's own `url` (or, better, a relation to `Media`), so the stored address always comes from our data.
- [ ] Optionally mark media as attached, so a cleanup job can delete uploads that were never used or were replaced.

**If URLs stay for now:** reject any URL that does not start with `R2_PUBLIC_URL`, then look up the `Media` row by `url` and apply the same owner, purpose and status checks. A prefix check alone keeps out third-party links but still accepts another user's upload or an unconfirmed one.

**Frontend today:** uses the existing flow (presign → upload to R2 → confirm → send the returned `url`). Switching to ids is a small change in the upload helper once this ships.

## 9. Frontend plan

1. Admin auth: done on the frontend (shared session via `/auth/session`, `/login` with Google, login required for every page). `http://localhost:3001` is an Authorized JavaScript origin on the Google OAuth client.
2. Onboarding: wire `/api/onboarding/*` (needs a login only). Images go through `/api/upload` and are sent as URLs until section 8 ships.
3. Vendor screens: Select a Trek (`/master-trek/vendor`), the create-package steps, schedules, dashboard. These need section 2.
