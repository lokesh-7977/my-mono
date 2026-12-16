# Onboarding profile — backend checklist

**Status:** Open. **Start with §4: identity documents are public (urgent).** Also left: a client decision (§3). Everything else shipped (2026-12-10 and 2026-12-11) and is in [`../done/onboarding/onboarding-profile-checklist.md`](../done/onboarding/onboarding-profile-checklist.md), with its Resolution.

**Audience:** Backend team.

**Scope:** `/api/onboarding/certifications` for the admin onboarding wizard's Upload Certificate step.

**Related:** document rules: [`../../context/onboarding/document-rules.md`](../../context/onboarding/document-rules.md).

---

## 3. Documents

- [ ] **`certificateNumber` — decision pending with the client.** For identity documents this is the Aadhaar or PAN number, which is sensitive personal data (Aadhaar especially is regulated). It is optional today and the form doesn't collect it. Options:
  - keep it optional and don't collect it (simplest; staff verify from the uploaded file);
  - collect it only for some types, store Aadhaar masked (last 4 digits) and encrypted at rest, never return the full value.

## 4. Identity documents are public (urgent)

Found 2026-12-17. Public endpoints return **every** approved document of a vendor, so anyone, without logging in, gets a vendor's Aadhaar or PAN entry **with the link to the file**, and the file opens for anyone with the link. The website hides them from its pages, but the API response still carries them.

- [ ] **Stop returning them.** Public responses include only `PROFESSIONAL_CERTIFICATION`, `SAFETY_TRAINING` and `PROFESSIONAL_LICENSE`. Never `IDENTITY_PROOF`; `INSURANCE`, `OTHER` and documents without a `documentType` stay private too. All three places:
  - `GET /api/vendor/{vendorId}/public-profile` (`vendor.repository.ts`);
  - `GET /api/team/{teamId}/public-profile`, for each member (`team.repository.ts`);
  - the guide's badges on `GET /api/package/public/{id}` (`guide-profile.repository.ts`): they show "Aadhaar Card" as a badge.
- [ ] **Drop `certificateUrl`, `certificateNumber` and `verificationStatus` from public responses**, for every document. The website uses only the title, issuer and dates.
- [ ] **Make the files private.** `CERTIFICATE` uploads are served from the public image domain. Keep them in a private bucket, and give the owner and staff short-lived signed links.
- [ ] **Clean up what is already out there:** move existing identity files to new private keys and delete the public copies, so links that were already returned stop working.
- [ ] Add a test that an approved `IDENTITY_PROOF` never appears in a public response.
- Then the website can drop its filter by name (`apps/web/lib/qualifications.ts`).

## 5. Language names on public profiles

- [ ] `GET /api/vendor/{vendorId}/public-profile` returns `languages` as `[{ code, name }]`, like the onboarding profile does, instead of bare codes (`["hi", "en"]`). The website loads the whole language list to show the names. Check the team's public profile too.
