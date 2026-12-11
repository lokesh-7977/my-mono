# Admin portal access — backend checklist

**Status:** Open (§8 partly shipped 2026-12-11). Only what is left; the implemented part and its Resolution are in [`../done/admin/admin-access-checklist.md`](../done/admin/admin-access-checklist.md).

**Audience:** Backend team.

**Scope:** what the API needs so `apps/admin` (the vendor and staff portal) can call it with the same login as `apps/web`. Section 1 is done. Section 2 blocks vendor API work from admin. Sections 3, 5, 6 and 7 are login and session fixes; 5 and 7 can log users out or keep them logged in by mistake. Section 4 is a data correctness fix for the admin trek screens. Section 8 stops image fields accepting third-party or unconfirmed URLs.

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

**Progress (2026-12-11).** Media ids are accepted (URLs still accepted during the transition, not both in one request) for `avatarMediaId`, experience `imageMediaIds[]` and `certificateMediaId` (onboarding), package `galleryMediaIds[]` and itinerary `imageMediaIds[]`. Each id must be a confirmed (`UPLOADED`) upload of the caller with the field's purpose, or media already on the record or its master trek (staff photos); the stored URL comes from the `Media` row (`resolveImageField` in `services/media-ownership.service.ts`). **Still open:** reviews (`imageUrls`, URL check only), team `logoUrl` (no check; needs the purpose decision), and the staff-only master trek and location fields.

**Fix (recommended): accept media ids, not URLs.**

- [ ] Replace each URL field with a media id field, or accept both during a transition. Done for onboarding and packages; left: reviews, team logo, master trek and location (staff).
- [ ] For each id, load the `Media` row and reject (400) unless `ownerId` is the caller, `purpose` matches the field (table above) and `status` is `UPLOADED`. Staff-only endpoints may allow media owned by any admin. Done wherever ids are accepted.
- [ ] Store the row's own `url` (or, better, a relation to `Media`), so the stored address always comes from our data.
- [ ] Optionally mark media as attached, so a cleanup job can delete uploads that were never used or were replaced.

**If URLs stay for now:** reject any URL that does not start with `R2_PUBLIC_URL`, then look up the `Media` row by `url` and apply the same owner, purpose and status checks. A prefix check alone keeps out third-party links but still accepts another user's upload or an unconfirmed one.

**Frontend today:** uses the existing flow (presign → upload to R2 → confirm → send the returned `url`). Switching to ids is a small change in the upload helper once this ships.
