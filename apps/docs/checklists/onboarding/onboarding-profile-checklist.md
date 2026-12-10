# Onboarding profile — backend checklist

**Status:** Open. §2-§5 and most of §6 implemented (2026-12-10); `certificateNumber`, year of issue and the resolved permanent address wait on decisions.

**Audience:** Backend team.

**Scope:** what the admin onboarding Identity, Role, Experience and Upload Certificate steps (`apps/admin/components/onboarding/`) need from `/api/onboarding/profile`, `/vendor-profile`, `/experiences` and `/certifications` beyond what they accept today.

**Related:** [`language-options-checklist.md`](../done/onboarding/language-options-checklist.md) (languages), [`../admin/admin-access-checklist.md`](../admin/admin-access-checklist.md) §8 (image URLs).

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
- [ ] Decide whether staff screens should show the resolved permanent address (`permanentSameAsCurrent ? address : permanentAddress`); if so, resolve it in the response as `permanentAddressResolved` rather than in every client.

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
- [ ] Optional: allow the same edits to expertise, experiences and certifications only while `DRAFT`/`REJECTED`, so the whole onboarding locks on submit.

**Done when** a vendor can switch from Trek Leader to Local Trail Guide before submitting, the change is stored, and after submitting the switch is refused.

## 5. Experiences (Experience step)

The Experience step saves years, treks led and regions with `PATCH /vendor-profile/expertise` (overwrites, fine to repeat), then adds the "most recent adventure" with `POST /api/onboarding/experiences`. Each POST adds a new `UserExperience`, and there is no way to list, edit or delete one. So the admin posts it once per visit and blocks edits after that; a vendor who comes back on a later visit and continues will add a second copy.

- [x] `GET /api/onboarding/experiences`: the current user's experiences (newest first), so the step can prefill and skip re-posting.
- [x] `PATCH /api/onboarding/experiences/{id}` (description, imageUrls) and `DELETE /api/onboarding/experiences/{id}`, owner only, while `verificationStatus` is `PENDING`.
- [x] Limit `description` to 2,500 characters and `imageUrls` to 3 (the form's limits); check `imageUrls` against our uploads (admin access checklist §8).
- [x] Optional: include expertise (`experienceYears`, `treksLed`, `regionsWorkedIn`) in the §4 `GET` response so the step can prefill those too.

## 6. Documents (Upload Certificate step) — blocks saving

The step collects, per document: type, name, issuing authority, year of issue, optional expiry date and one uploaded file. The rules per role (required Identity Proof for everyone; BMC for Trek Leaders; BMC, AMC, Search and Rescue and Wilderness First Aid for Mountaineers) are in [`../../context/onboarding/document-rules.md`](../../context/onboarding/document-rules.md).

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

- [ ] **`certificateNumber` — decision pending with the client.** For identity documents this is the Aadhaar or PAN number, which is sensitive personal data (Aadhaar especially is regulated). Options:
  - make it optional and don't collect it (simplest; staff verify from the uploaded file);
  - collect it only for some types, store Aadhaar masked (last 4 digits) and encrypted at rest, never return the full value.

  Until decided, the API must at least accept a missing value, or no document can be saved.
- [x] Add `documentType` to `UserCertification` and the request: one of `IDENTITY_PROOF`, `PROFESSIONAL_CERTIFICATION`, `SAFETY_TRAINING`, `PROFESSIONAL_LICENSE`, `INSURANCE`, `OTHER` (the keys in `certificate.config.ts`). Return it in responses.
- [ ] Year of issue: either accept `issueYear` (integer), or confirm that `issuedAt` = 1 January of that year is acceptable.
- [x] `GET /api/onboarding/certifications` (current user's documents), plus `PATCH` and `DELETE /api/onboarding/certifications/{id}`, owner only, while the vendor profile is `DRAFT` or `REJECTED`. Without these, going back and forth on the step adds duplicates, like experiences (§5).
- [x] Check `certificateUrl` against our uploads (purpose `CERTIFICATE`, owned by the user; admin access checklist §8).
- [x] On `POST /onboarding/submit`, reject (400 with a list) when a required document for the vendor's role is missing — the rules in the context doc above. The form enforces it, but the API must not trust the form.
- [ ] **Update the required documents (rules changed 2026-12-10).** `REQUIRED_DOCUMENTS` in `apps/api/src/utils/onboarding-documents.ts` still lists "Mountaineering Certification" with names `BMC/AMC`, `IMF`, `Mountaineering Institute`, so a vendor who uploads the new documents is refused on submit. The new rules (details in the context doc):

  | Label | `documentType` | Roles | Name |
  |---|---|---|---|
  | Identity Proof | `IDENTITY_PROOF` | all | `Aadhaar Card` or `PAN Card` (unchanged) |
  | Basic Mountaineering Course (BMC) | `PROFESSIONAL_CERTIFICATION` | Trek Leader, Mountaineer | `BMC` |
  | Advanced Mountaineering Course (AMC) | `PROFESSIONAL_CERTIFICATION` | Mountaineer | `AMC` |
  | Search and Rescue | `SAFETY_TRAINING` | Mountaineer | `Search and Rescue` |
  | Wilderness First Aid | `SAFETY_TRAINING` | Mountaineer | `Wilderness First Aid` |

  Also update the IMF row in `apps/api/src/scripts/seed-staging.ts` if staging should pass submit.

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
