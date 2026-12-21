# Onboarding profile — backend checklist

**Status:** Open. **The private bucket and the move of existing files must still be run (§4, urgent):** until then, links that were already given out keep working. Everything else shipped (2026-12-10, 2026-12-11 and 2026-12-19) and is in [`../done/onboarding/onboarding-profile-checklist.md`](../done/onboarding/onboarding-profile-checklist.md), with its Resolution.

**Audience:** Backend team.

**Scope:** `/api/onboarding/certifications` for the admin onboarding wizard's Upload Certificate step.

**Related:** document rules: [`../../context/onboarding/document-rules.md`](../../context/onboarding/document-rules.md).

---

## 4. Identity documents are public (urgent)

Found 2026-12-17: public endpoints returned every approved document of a vendor, Aadhaar and PAN included, with a link anyone could open. Fixed in the code on 2026-12-19 (checked on 2026-12-21: the public vendor profile has no identity document, file link or number). Files whose links were already given out are still public until the clean-up below runs.

- [ ] **Clean up what is already out there.** The script is ready: create a bucket without public access, set `R2_PRIVATE_BUCKET`, then `pnpm --filter api migrate:private-certificates` (dry run) and the same with `--apply --delete-public`. It can be stopped and run again. Was: move existing identity files to new private keys and delete the public copies, so links that were already returned stop working.
- Then the website can drop its filter by name (`apps/web/lib/qualifications.ts`).
