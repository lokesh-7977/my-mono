# Onboarding profile — backend checklist

**Status:** Implemented (2026-12-10; second round 2026-12-11, below). `certificateNumber`, the identity documents and language names shipped on 2026-12-19 (last section). Only the clean-up of files already shared is left, in [`../../onboarding/onboarding-profile-checklist.md`](../../onboarding/onboarding-profile-checklist.md).

**Audience:** Backend team.

**Scope:** what the admin onboarding Identity, Role, Experience and Upload Certificate steps (`apps/admin/components/onboarding/`) need from `/api/onboarding/profile`, `/vendor-profile`, `/experiences` and `/certifications` beyond what they accept today.

**Related:** [`language-options-checklist.md`](../onboarding/language-options-checklist.md) (languages), [`../../admin/admin-access-checklist.md`](../../admin/admin-access-checklist.md) §8 (image URLs).

---

## 1. Current situation

- The profile has a single `User.address String?`, and `PATCH /api/onboarding/profile` takes one `address` (`apps/api/src/validators/onboarding.validator.ts`).
- The design asks vendors for a **current** and a **permanent** address, with a "permanent is same as current" checkbox. Since the API cannot store the second one, the admin form hides it for now and sends the current address as `address`.
- There is no endpoint to read the onboarding profile back. The wizard keeps values in memory only, so a reload empties the form even though the data was saved.

## 2. Permanent address

- [x] Add to `User` (`packages/database/prisma/schema.prisma`):

```prisma
permanentAddress           String?
permanentSameAsCurrent     Boolean @default(false)
```

- [x] `PATCH /api/onboarding/profile` accepts:
  - `permanentSameAsCurrent: boolean` (optional);
  - `permanentAddress: string` (1–500 chars, optional).
- [x] Rule: when `permanentSameAsCurrent` is `true`, ignore any `permanentAddress` sent and store `null`. When it is `false`, `permanentAddress` is required (400 with a field message).
- [x] Keep `address` as the current address (no rename), so existing callers keep working. Apply the same 500-char limit to it.
- [x] Return both fields in `OnboardingProfileResponse`.

## 3. Read the profile back (priority)

- [x] `GET /api/onboarding/profile` (logged in): returns `OnboardingProfileResponse` for the current user, with `firstName` and `lastName` split as stored (today only `name` is returned), plus `email` read-only.
- [x] Same shape as the `PATCH` response, so the admin can cache one and update it from the other.

## 4. Vendor role: change during onboarding, lock after submit (priority)

Today `POST /api/onboarding/vendor-profile` creates the profile once (409 afterwards), requires `experienceYears`, and there is no way to read or change it. Seen on staging: a vendor picked Trek Leader, came back, picked Local Trail Guide; the API kept `TREK_LEADER` while the screen showed Local Trail Guide. The admin now warns the vendor when this can happen, but cannot fix it.

**Rule (product):** the vendor can change their role freely until they submit onboarding; after that it is locked. `verificationStatus` already models this: `DRAFT` until `POST /onboarding/submit`, then `PENDING`.

- [x] `PATCH /api/onboarding/vendor-profile` (logged in), body `{ vendorType }`:
  - `DRAFT` (or `REJECTED`, so a rejected vendor can correct it) → update, 200 with the profile;
  - `PENDING` or `APPROVED` → 409, message "Your role can't be changed after submitting onboarding.";
  - no profile → 404.
- [x] `GET /api/onboarding/vendor-profile` (logged in): the current user's vendor profile (`vendorType`, expertise, eligibility, `verificationStatus`), or 404 if none. Could be folded into the §3 response as `vendorProfile`.
- [x] Make `experienceYears` optional on create, so the Role step stops storing a `0` placeholder (the Experience step sets the real value through `PATCH /vendor-profile/expertise`).
- [x] Keep `POST` create-only (409 if it exists), so the frontend can tell create from change.

**Done when** a vendor can switch from Trek Leader to Local Trail Guide before submitting, the change is stored, and after submitting the switch is refused.

## 5. Experiences (Experience step)

The Experience step saves years, treks led and regions with `PATCH /vendor-profile/expertise` (overwrites, fine to repeat), then adds the "most recent adventure" with `POST /api/onboarding/experiences`. Each POST adds a new `UserExperience`, and there is no way to list, edit or delete one. So the admin posts it once per visit and blocks edits after that; a vendor who comes back on a later visit and continues will add a second copy.

- [x] `GET /api/onboarding/experiences`: the current user's experiences (newest first), so the step can prefill and skip re-posting.
- [x] `PATCH /api/onboarding/experiences/{id}` (description, imageUrls) and `DELETE /api/onboarding/experiences/{id}`, owner only, while `verificationStatus` is `PENDING`.
- [x] Limit `description` to 2,500 characters and `imageUrls` to 3 (the form's limits); check `imageUrls` against our uploads (admin access checklist §8).
- [x] Optional: include expertise (`experienceYears`, `treksLed`, `regionsWorkedIn`) in the §4 `GET` response so the step can prefill those too.

## 6. Documents (Upload Certificate step) — blocks saving

The step collects, per document: type, name, issuing authority, year of issue, optional expiry date and one uploaded file. The rules per role (required Identity Proof for everyone; BMC for Trek Leaders; BMC, AMC, Search and Rescue and Wilderness First Aid for Mountaineers) are in [`../../context/onboarding/document-rules.md`](../../../context/onboarding/document-rules.md).

The step already posts each document to `POST /api/onboarding/certifications` when the vendor continues, but **every request is rejected (400) until `certificateNumber` stops being required**:

| Form field | API field | Gap |
|---|---|---|
| Document Name | `title` | — |
| Issuing Authority | `issuingOrganization` | — |
| Uploaded file | `certificateUrl` | — |
| Expiry Date (`YYYY-MM-DD`, optional) | `expiresAt` | — |
| Year of Issue (`2019`) | `issuedAt` (ISO datetime) | The form asks for a year only. Frontend can send 1 January of that year unless the API takes a year. |
| Document Type | — | **No field.** |
| — | `certificateNumber` (**required**) | **The form doesn't ask for it.** |

- [x] Add `documentType` to `UserCertification` and the request: one of `IDENTITY_PROOF`, `PROFESSIONAL_CERTIFICATION`, `SAFETY_TRAINING`, `PROFESSIONAL_LICENSE`, `INSURANCE`, `OTHER` (the keys in `certificate.config.ts`). Return it in responses.
- [x] `GET /api/onboarding/certifications` (current user's documents), plus `PATCH` and `DELETE /api/onboarding/certifications/{id}`, owner only, while the vendor profile is `DRAFT` or `REJECTED`. Without these, going back and forth on the step adds duplicates, like experiences (§5).
- [x] Check `certificateUrl` against our uploads (purpose `CERTIFICATE`, owned by the user; admin access checklist §8).
- [x] On `POST /onboarding/submit`, reject (400 with a list) when a required document for the vendor's role is missing — the rules in the context doc above. The form enforces it, but the API must not trust the form.

**Done when** a Trek Leader can save an Aadhaar card and an IMF certificate with their types, reload, see both, edit one and delete an extra one.

## 7. Frontend plan

- Once §2 ships, the admin restores the permanent address field and checkbox (the zod rule already existed: required unless "same as current") and sends both fields.
- Once §3 ships, the wizard prefills the Identity step from `GET /api/onboarding/profile` instead of from the session name and email.
- Once §4 ships, the Role step loads the saved role (preselected), sends `POST` the first time and `PATCH` when the vendor changes it, stops sending the `experienceYears` placeholder, and shows the role read-only once onboarding is submitted. The "role may not match" warning goes away.
- Once §5 ships, the Experience step prefills the latest experience and updates it instead of posting a new one.
- Once §6 ships, the Upload Certificate step saves each document (`POST` new, `PATCH` changed, `DELETE` removed) when the vendor continues to the preview page. Submitting for review (`POST /onboarding/submit`) happens on the preview page, not on this step.
- Email stays read-only in the form: the profile endpoint does not change it, and changing a login email needs its own verified flow.

**Done when** a vendor can save a different permanent address, reload the page, and see both addresses filled in.

## Resolution (backend, 2026-12-10)

Needs `prisma db push` for the new fields (`User.firstName`, `lastName`, `permanentAddress`, `permanentSameAsCurrent`, `locationId`; `UserCertification.documentType`).

- **§2** `permanentSameAsCurrent: true` stores `permanentAddress: null`; `false` without `permanentAddress` is a 400 on `permanentAddress`. `address` and `permanentAddress` are limited to 500 characters.
- **§3** `GET /api/onboarding/profile` returns the same shape as `PATCH`: `firstName` / `lastName` as stored (split from `name` for older rows), read-only `email`, both addresses, `location` with its chain, and `languages` as `[{ code, name }]`.
- **§4** `GET` and `PATCH /api/onboarding/vendor-profile` as specified (409 "Your role can't be changed after submitting onboarding." when `PENDING`/`APPROVED`). The `GET` includes expertise and eligibility. `experienceYears` is optional on create. The optional lock of expertise and eligibility after submit is **not** done.
- **§5** `GET /experiences` (newest first, self-submitted only), `PATCH` / `DELETE /experiences/{id}` for the owner while the experience is `PENDING` (409 once reviewed). Description max 2,500, at most 3 images, checked against the caller's `EXPERIENCE_PROOF` uploads.
- **§6** `certificateNumber` is now optional (nothing collected until the client decides). `documentType` is **required** on `POST` and optional on `PATCH`. `GET /certifications`, `PATCH` / `DELETE /certifications/{id}` for the owner while the vendor profile is `DRAFT`/`REJECTED`; an edited document returns to `PENDING`. `certificateUrl` must be the caller's `CERTIFICATE` upload. `POST /submit` answers 400 "Missing required documents: Identity Proof, Mountaineering Certification" using the rules in `apps/api/src/utils/onboarding-documents.ts` (mirror of `certificate.config.ts`). `issuedAt` still takes a datetime: send 1 January of the year until the year question is decided.

---

## Second round (shipped 2026-12-11)

Moved here from the open checklist once implemented.

- [x] **Permanent address (§1).** Staff and the vendor see the resolved address: `permanentAddressResolved` (`permanentSameAsCurrent ? address : permanentAddress`) on `GET`/`PATCH /api/onboarding/profile` and on the staff application detail (`GET /api/admin/vendors/{userId}`, under `user`).
- [x] **Lock the whole onboarding on submit (§2).** Eligibility, expertise, experiences (add, edit, delete) and documents answer 409 "… can't be changed after submitting onboarding." unless the vendor profile is `DRAFT` or `REJECTED`. Experiences also stay locked per experience once staff review it.
- [x] **Year of issue (§3).** `POST`/`PATCH /certifications` accept `issueYear` (integer, 1950 to this year), stored as `issuedAt` = 1 January of that year (UTC); `issuedAt` (full date) is still accepted, not both. Responses include `issueYear`.
- [x] **Regions as location ids (§4).** `PATCH /vendor-profile/expertise` takes `regionIds: string[]` (1–50 ids from `/api/location`; unknown ids are a 400). `regionsWorkedIn` (state names) is still accepted during the transition and matched to states ignoring case (unknown names are a 400); not both. Stored as `VendorProfile.regionIds`, with `regionsWorkedIn` kept as the matching names. `GET /vendor-profile`, the `PATCH` response and the staff application detail return `regions: [{ id, name, type }]`.
- [x] **Free-text state / city / country (§4).** `PATCH /api/onboarding/profile` no longer accepts them (they are dropped if sent); they are derived from `locationId`.
- [x] **Onboarding status in the session (§5).** `GET /api/auth/session` (under `user`), `GET /api/auth/me` and the Google login response include `onboardingStatus`: `null` (no vendor profile), `DRAFT`, `PENDING`, `APPROVED` or `REJECTED`.
- [x] **Approval without a new login (§5).** Already true: `GET /api/auth/session` and `POST /api/auth/refresh` sign the new access token with the role stored on the user, so after approval the next session check returns `VENDOR` (covered by `auth-session.test.ts`).
- [x] **Media ids for onboarding uploads** (admin access checklist §8): `avatarMediaId`, `imageMediaIds[]` (experiences) and `certificateMediaId`, each a confirmed upload of the caller with the field's purpose; the stored URL comes from the `Media` row. The URL fields stay during the transition (not both in one request).

### Resolution (backend, 2026-12-11)

Needs `prisma db push` (adds `VendorProfile.regionIds`), then `pnpm --filter api backfill:vendor-regions` (add `--dry-run` first) to fill `regionIds` from the stored state names; names with no matching state are reported and stay only in `regionsWorkedIn`.

**Frontend:** the Experience step sends `regionIds` (`state.id`) and prefills from `regions`; uploads send the media id returned by `POST /api/upload` instead of the URL; the admin routes trekkers from `session.user.onboardingStatus` and drops the extra `GET /vendor-profile` in `server-session.ts`.

## Shipped by 2026-12-19 (moved from the open checklist on 2026-12-21)

### 3. Documents

- [x] **`certificateNumber`: kept optional and not collected** (2026-12-19, the first option; the client may still change it). The API now refuses (400) a number on an `IDENTITY_PROOF`, so no Aadhaar or PAN number is stored.

  The question was: For identity documents this is the Aadhaar or PAN number, which is sensitive personal data (Aadhaar especially is regulated). It is optional today and the form doesn't collect it. Options:
  - keep it optional and don't collect it (simplest; staff verify from the uploaded file);
  - collect it only for some types, store Aadhaar masked (last 4 digits) and encrypted at rest, never return the full value.

### 4. Identity documents are public (urgent)

- [x] **Stop returning them.** Public responses include only `PROFESSIONAL_CERTIFICATION`, `SAFETY_TRAINING` and `PROFESSIONAL_LICENSE`. Never `IDENTITY_PROOF`; `INSURANCE`, `OTHER` and documents without a `documentType` stay private too. All three places:
  - `GET /api/vendor/{vendorId}/public-profile` (`vendor.repository.ts`);
  - `GET /api/team/{teamId}/public-profile`, for each member (`team.repository.ts`);
  - the guide's badges on `GET /api/package/public/{id}` (`guide-profile.repository.ts`): they show "Aadhaar Card" as a badge.
- [x] **Drop `certificateUrl`, `certificateNumber` and `verificationStatus` from public responses**, for every document. The website uses only the title, issuer and dates.
- [x] **Make the files private.** `CERTIFICATE` uploads are served from the public image domain. Keep them in a private bucket, and give the owner and staff short-lived signed links.
- [x] Add a test that an approved `IDENTITY_PROOF` never appears in a public response (`identity-document-privacy.test.ts`, 2026-12-19: all three places, and the file link and number).

### 5. Language names on public profiles

- [x] `GET /api/vendor/{vendorId}/public-profile` returns `languages` as `[{ code, name }]`, like the onboarding profile does, instead of bare codes (`["hi", "en"]`). The website loads the whole language list to show the names. Check the team's public profile too.
