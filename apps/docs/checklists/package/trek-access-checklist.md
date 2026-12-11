# Trek access — backend checklist

**Status:** Open (later). §1, §2 and §4 shipped on 2026-12-11 (see [`../done/package/trek-access-checklist.md`](../done/package/trek-access-checklist.md)).

**Audience:** Backend team and product.

**Rule:** [`../../context/package/trek-access-rules.md`](../../context/package/trek-access-rules.md) (open question 2: what a trek role upgrade request contains and who approves it).

---

## 3. Experience role + trek role (later)

A vendor can hold an experience role and, after an approved upgrade, a trek role, and the profile shows both. Today `VendorProfile.vendorType` holds a single role.

- [ ] Model more than one role per vendor (for example `trekRole` and `experienceRole`, or `vendorTypes VendorType[]`), keeping each role's verification status separate.
- [ ] A **trek role upgrade request**: the vendor asks for a trek role, uploads that role's required certificates (document rules), staff approve or reject it; approval adds the trek role without removing the experience role.
- [ ] Trek access reads the trek role; experience features read the experience role.
- [ ] Return both roles on the vendor's profile and the public guide profile.
