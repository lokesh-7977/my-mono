# Onboarding profile — backend checklist

**Status:** Open. **§3 and §4 are the priority:** without them, a vendor who leaves onboarding halfway comes back to an empty form even though the data is saved, and a changed role is silently not saved.

**Audience:** Backend team.

**Scope:** what the admin onboarding Identity, Role and Experience steps (`apps/admin/components/onboarding/`) need from `PATCH /api/onboarding/profile` `/api/onboarding/vendor-profile` and `/api/onboarding/experiences` beyond what they accept today.

**Related:** [`language-options-checklist.md`](./language-options-checklist.md) (languages), [`../admin/admin-access-checklist.md`](../admin/admin-access-checklist.md) §8 (image URLs).

---

## 1. Current situation

- The profile has a single `User.address String?`, and `PATCH /api/onboarding/profile` takes one `address` (`apps/api/src/validators/onboarding.validator.ts`).
- The design asks vendors for a **current** and a **permanent** address, with a "permanent is same as current" checkbox. Since the API cannot store the second one, the admin form hides it for now and sends the current address as `address`.
- There is no endpoint to read the onboarding profile back. The wizard keeps values in memory only, so a reload empties the form even though the data was saved.

## 2. Permanent address

- [ ] Add to `User` (`packages/database/prisma/schema.prisma`):

```prisma
permanentAddress           String?
permanentSameAsCurrent     Boolean @default(false)
```

- [ ] `PATCH /api/onboarding/profile` accepts:
  - `permanentSameAsCurrent: boolean` (optional);
  - `permanentAddress: string` (1–500 chars, optional).
- [ ] Rule: when `permanentSameAsCurrent` is `true`, ignore any `permanentAddress` sent and store `null`. When it is `false`, `permanentAddress` is required (400 with a field message).
- [ ] Keep `address` as the current address (no rename), so existing callers keep working. Apply the same 500-char limit to it.
- [ ] Return both fields in `OnboardingProfileResponse`.
- [ ] Decide whether staff screens should show the resolved permanent address (`permanentSameAsCurrent ? address : permanentAddress`); if so, resolve it in the response as `permanentAddressResolved` rather than in every client.

## 3. Read the profile back (priority)

- [ ] `GET /api/onboarding/profile` (logged in): returns `OnboardingProfileResponse` for the current user, with `firstName` and `lastName` split as stored (today only `name` is returned), plus `email` read-only.
- [ ] Same shape as the `PATCH` response, so the admin can cache one and update it from the other.

## 4. Vendor role: change during onboarding, lock after submit (priority)

Today `POST /api/onboarding/vendor-profile` creates the profile once (409 afterwards), requires `experienceYears`, and there is no way to read or change it. Seen on staging: a vendor picked Trek Leader, came back, picked Local Trail Guide; the API kept `TREK_LEADER` while the screen showed Local Trail Guide. The admin now warns the vendor when this can happen, but cannot fix it.

**Rule (product):** the vendor can change their role freely until they submit onboarding; after that it is locked. `verificationStatus` already models this: `DRAFT` until `POST /onboarding/submit`, then `PENDING`.

- [ ] `PATCH /api/onboarding/vendor-profile` (logged in), body `{ vendorType }`:
  - `DRAFT` (or `REJECTED`, so a rejected vendor can correct it) → update, 200 with the profile;
  - `PENDING` or `APPROVED` → 409, message "Your role can't be changed after submitting onboarding.";
  - no profile → 404.
- [ ] `GET /api/onboarding/vendor-profile` (logged in): the current user's vendor profile (`vendorType`, expertise, eligibility, `verificationStatus`), or 404 if none. Could be folded into the §3 response as `vendorProfile`.
- [ ] Make `experienceYears` optional on create, so the Role step stops storing a `0` placeholder (the Experience step sets the real value through `PATCH /vendor-profile/expertise`).
- [ ] Keep `POST` create-only (409 if it exists), so the frontend can tell create from change.
- [ ] Optional: allow the same edits to expertise, experiences and certifications only while `DRAFT`/`REJECTED`, so the whole onboarding locks on submit.

**Done when** a vendor can switch from Trek Leader to Local Trail Guide before submitting, the change is stored, and after submitting the switch is refused.

## 5. Experiences (Experience step)

The Experience step saves years, treks led and regions with `PATCH /vendor-profile/expertise` (overwrites, fine to repeat), then adds the "most recent adventure" with `POST /api/onboarding/experiences`. Each POST adds a new `UserExperience`, and there is no way to list, edit or delete one. So the admin posts it once per visit and blocks edits after that; a vendor who comes back on a later visit and continues will add a second copy.

- [ ] `GET /api/onboarding/experiences`: the current user's experiences (newest first), so the step can prefill and skip re-posting.
- [ ] `PATCH /api/onboarding/experiences/{id}` (description, imageUrls) and `DELETE /api/onboarding/experiences/{id}`, owner only, while `verificationStatus` is `PENDING`.
- [ ] Limit `description` to 2,500 characters and `imageUrls` to 3 (the form's limits); check `imageUrls` against our uploads (admin access checklist §8).
- [ ] Optional: include expertise (`experienceYears`, `treksLed`, `regionsWorkedIn`) in the §4 `GET` response so the step can prefill those too.

## 6. Frontend plan

- Once §2 ships, the admin restores the permanent address field and checkbox (the zod rule already existed: required unless "same as current") and sends both fields.
- Once §3 ships, the wizard prefills the Identity step from `GET /api/onboarding/profile` instead of from the session name and email.
- Once §4 ships, the Role step loads the saved role (preselected), sends `POST` the first time and `PATCH` when the vendor changes it, stops sending the `experienceYears` placeholder, and shows the role read-only once onboarding is submitted. The "role may not match" warning goes away.
- Once §5 ships, the Experience step prefills the latest experience and updates it instead of posting a new one.
- Email stays read-only in the form: the profile endpoint does not change it, and changing a login email needs its own verified flow.

**Done when** a vendor can save a different permanent address, reload the page, and see both addresses filled in.
