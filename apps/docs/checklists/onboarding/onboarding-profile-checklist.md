# Onboarding profile — backend checklist

**Status:** Open. **§3 is the priority:** without it, a vendor who leaves onboarding halfway comes back to an empty form even though the data is saved.

**Audience:** Backend team.

**Scope:** what the admin onboarding Identity step (`apps/admin/components/onboarding/identity-step.tsx`) needs from `PATCH /api/onboarding/profile` beyond what it accepts today.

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

## 4. Frontend plan

- Once §2 ships, the admin restores the permanent address field and checkbox (the zod rule already existed: required unless "same as current") and sends both fields.
- Once §3 ships, the wizard prefills the Identity step from `GET /api/onboarding/profile` instead of from the session name and email.
- Email stays read-only in the form: the profile endpoint does not change it, and changing a login email needs its own verified flow.

**Done when** a vendor can save a different permanent address, reload the page, and see both addresses filled in.
