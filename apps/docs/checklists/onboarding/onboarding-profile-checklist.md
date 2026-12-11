# Onboarding profile — backend checklist

**Status:** Open. Only a client decision is left; everything else shipped (2026-12-10 and 2026-12-11) and is in [`../done/onboarding/onboarding-profile-checklist.md`](../done/onboarding/onboarding-profile-checklist.md), with its Resolution.

**Audience:** Backend team.

**Scope:** `/api/onboarding/certifications` for the admin onboarding wizard's Upload Certificate step.

**Related:** document rules: [`../../context/onboarding/document-rules.md`](../../context/onboarding/document-rules.md).

---

## 3. Documents

- [ ] **`certificateNumber` — decision pending with the client.** For identity documents this is the Aadhaar or PAN number, which is sensitive personal data (Aadhaar especially is regulated). It is optional today and the form doesn't collect it. Options:
  - keep it optional and don't collect it (simplest; staff verify from the uploaded file);
  - collect it only for some types, store Aadhaar masked (last 4 digits) and encrypted at rest, never return the full value.
