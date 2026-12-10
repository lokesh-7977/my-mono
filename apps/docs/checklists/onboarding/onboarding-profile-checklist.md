# Onboarding profile — backend checklist

**Status:** Open. What is left of the onboarding work after §2–§6 shipped (2026-12-10): items waiting on decisions, regions as location ids, and onboarding status for routing.

**Audience:** Backend team.

**Scope:** `/api/onboarding/*` and `/api/auth/session` for the admin onboarding wizard (`apps/admin/components/onboarding/`) and its review page (`/onboarding/review`).

**Related:** the implemented part, with its Resolution: [`../done/onboarding/onboarding-profile-checklist.md`](../done/onboarding/onboarding-profile-checklist.md). Document rules: [`../../context/onboarding/document-rules.md`](../../context/onboarding/document-rules.md).

---

## 1. Permanent address

- [ ] Decide whether staff screens should show the resolved permanent address (`permanentSameAsCurrent ? address : permanentAddress`); if so, resolve it in the response as `permanentAddressResolved` rather than in every client.

## 2. Lock the whole onboarding on submit

The role is already locked once the vendor profile is `PENDING` or `APPROVED`, and so are documents.

- [ ] Optional: allow edits to expertise (`PATCH /vendor-profile/expertise`) and experiences only while the profile is `DRAFT`/`REJECTED`, so everything locks on submit. Experiences are currently locked per experience once staff review it, not on submit.

## 3. Documents

- [ ] **`certificateNumber` — decision pending with the client.** For identity documents this is the Aadhaar or PAN number, which is sensitive personal data (Aadhaar especially is regulated). It is optional today and the form doesn't collect it. Options:
  - keep it optional and don't collect it (simplest; staff verify from the uploaded file);
  - collect it only for some types, store Aadhaar masked (last 4 digits) and encrypted at rest, never return the full value.
- [ ] Year of issue: either accept `issueYear` (integer), or confirm that `issuedAt` = 1 January of that year (what the form sends) is acceptable.
- [x] **Update the required documents (rules changed 2026-12-10; done 2026-12-11).** `REQUIRED_DOCUMENTS` in `apps/api/src/utils/onboarding-documents.ts` listed "Mountaineering Certification" with names `BMC/AMC`, `IMF`, `Mountaineering Institute`, so a vendor who uploads the new documents is refused on submit. The new rules:

  | Label | `documentType` | Roles | Name |
  |---|---|---|---|
  | Identity Proof | `IDENTITY_PROOF` | all | `Aadhaar Card` or `PAN Card` (unchanged) |
  | Basic Mountaineering Course (BMC) | `PROFESSIONAL_CERTIFICATION` | Trek Leader, Mountaineer | `BMC` |
  | Advanced Mountaineering Course (AMC) | `PROFESSIONAL_CERTIFICATION` | Mountaineer | `AMC` |
  | Search and Rescue | `SAFETY_TRAINING` | Mountaineer | `Search and Rescue` |
  | Wilderness First Aid | `SAFETY_TRAINING` | Mountaineer | `Wilderness First Aid` |

  Also update the IMF row in `apps/api/src/scripts/seed-staging.ts` if staging should pass submit.

## 4. Regions as location ids, not text

The Identity step already stores the home region as a location id (`locationId`, e.g. `STATE:5`). The Experience step's "Region you've worked in" still sends state **names**: `PATCH /api/onboarding/vendor-profile/expertise` takes `regionsWorkedIn: string[]` (`["Uttarakhand", "Himachal Pradesh"]`) and stores the text. Names can be misspelt, don't follow renames, and can't be used to filter vendors by region or show them on location pages.

- [ ] Accept `regionIds: string[]` (1 or more location ids from `/api/location`, states for now) on `PATCH /vendor-profile/expertise`; reject unknown ids (400). Keep `regionsWorkedIn` during a transition, or drop it once the admin switches.
- [ ] Store them as ids (`VendorProfile.regionIds String[]`, or a relation to `Location`), and backfill existing rows by matching the stored names to state locations.
- [ ] Return regions with names in `GET /vendor-profile`, e.g. `regions: [{ id, name, type }]`, so the step and the review page can show them without another lookup.
- [ ] Profile: `PATCH /api/onboarding/profile` still accepts free-text `state`, `city` and `country` next to `locationId`. Since they are derived from `locationId`, stop accepting them (or ignore them) so the two can't disagree.

**Frontend once this ships:** the Experience step's region picker sends `state.id` instead of `state.name`, and prefills from `regions`.

## 5. Onboarding status for routing

The admin sends a trekker (role `USER`) to the wizard or the review page depending on the vendor profile status: wizard while there is none, `DRAFT` or `REJECTED`; review page (read-only) once `PENDING`. Today it learns the status with an extra server-side `GET /api/onboarding/vendor-profile` on every page load for these users (`apps/admin/lib/auth/server-session.ts`).

- [ ] Return the onboarding status with the session: `GET /api/auth/session` (and the login responses) include `onboardingStatus`: `null` (no vendor profile), `DRAFT`, `PENDING`, `APPROVED` or `REJECTED`. The admin then routes from the session and drops the extra call.
- [ ] **Approval reaches the vendor without a new login.** When staff approve, the user's role becomes `VENDOR`, but the role is carried in the access token and the session. Make sure the next `GET /api/auth/session` (or token refresh) returns the new role, so the vendor is moved from the review page to the dashboard. Today an approved vendor may stay on the review page until they sign in again.
- [ ] Rejection: the same session field lets the admin reopen the wizard for `REJECTED` and show `rejectionReason` on the review page (already returned by `GET /vendor-profile`).

**Done when** a vendor who submits sees the review page on every visit without an extra API call, and after approval reaches the dashboard on their next page load.
