# Onboarding profile — backend checklist

**Status:** Open. **§3 is the priority:** without it, a vendor who leaves onboarding halfway comes back to an empty form even though the data is saved.

**Audience:** Backend team.

**Scope:** what the admin onboarding Identity and Role steps (`apps/admin/components/onboarding/`) need from `PATCH /api/onboarding/profile` and `/api/onboarding/vendor-profile` beyond what they accept today.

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

## 4. Vendor profile (Role step)

Today `POST /api/onboarding/vendor-profile` creates the profile once (409 afterwards), requires `experienceYears`, and there is no way to read or change it. The admin Role step therefore sends `experienceYears: 0` as a placeholder (the Experience step sets the real value through `PATCH /vendor-profile/expertise`), and on a 409 it moves on without knowing which role was saved.

- [ ] Make `experienceYears` optional on create, so no placeholder is stored.
- [ ] Let the role be changed while the profile is still `DRAFT`: either `PATCH /api/onboarding/vendor-profile` with `vendorType`, or make `POST` an upsert for `DRAFT` profiles. Reject once `verificationStatus` is `PENDING` or later.
- [ ] `GET /api/onboarding/vendor-profile` (logged in): the current user's vendor profile (role, expertise, eligibility, `verificationStatus`), or 404 if none. Could be folded into the §3 response as `vendorProfile`.

## 5. Frontend plan

- Once §2 ships, the admin restores the permanent address field and checkbox (the zod rule already existed: required unless "same as current") and sends both fields.
- Once §3 ships, the wizard prefills the Identity step from `GET /api/onboarding/profile` instead of from the session name and email.
- Once §4 ships, the Role step stops sending the placeholder, preselects the saved role, and lets the vendor change it while the profile is a draft.
- Email stays read-only in the form: the profile endpoint does not change it, and changing a login email needs its own verified flow.

**Done when** a vendor can save a different permanent address, reload the page, and see both addresses filled in.
