# Trek access — backend checklist

**Status:** Open (2026-12-11).

**Audience:** Backend team.

**Scope:** who may create packages on master treks, and on which treks. The rule is in [`../../context/package/trek-access-rules.md`](../../context/package/trek-access-rules.md): only **trek roles** (Local Trail Guide, Trek Leader, Mountaineer) and **admins** build packages on master treks; each trek role reaches a difficulty by the certificates its onboarding requires; experience roles never do unless staff approve a trek role for them. This checklist lists where the API deviates today.

**Related:** [`../../context/onboarding/document-rules.md`](../../context/onboarding/document-rules.md) (certificates per role).

---

## 1. Role → difficulty table

`apps/api/src/utils/vendor-capability.ts` (`VENDOR_CAPABILITY`) is used by `GET /api/package/creation-contexts` and by package creation (`createPackageService`), and differs from the rule:

| Role | API today | Rule |
|---|---|---|
| Local Trail Guide | Easy | Easy |
| Trek Leader | Moderate | Moderate |
| Mountaineer | Pro | Pro |
| Experience Organiser | **Moderate** | **No trek packages** |
| Activity Host | **Easy** | **No trek packages** |
| Camp Operator | **Easy** | **No trek packages** |

- [ ] Experience roles get no trek access: package creation refuses them (403 "Trek packages are for Local Trail Guides, Trek Leaders and Mountaineers"), and `creation-contexts` doesn't offer them an individual context for treks.
- [ ] Teams count only **trek-role** members when working out the team's level (today any member's `VENDOR_CAPABILITY` counts, so a team of Experience Organisers reaches Moderate). A team with no trek-role member gets no trek context.
- [ ] Preferably derive the levels from the certificates each difficulty requires (context doc §2 and §6) instead of a second hand-written table, so a rule change is made once.

## 2. Admins create packages

The rule lets staff build packages on any trek. Today:

- `POST /api/package` (and the other package editing routes) are `requireRole("VENDOR")`, so an admin gets 403.
- `GET /api/master-trek/vendor` is VENDOR only (the admin works around it with `GET /api/master-trek?status=ACTIVE`).
- `GET /api/package/creation-contexts` requires an approved vendor profile, which admins don't have.

- [ ] Allow `ADMIN` on package creation and editing, with no difficulty limit.
- [ ] Decide who the admin's package belongs to: the admin user, a "Scoutripper" team, or a vendor the admin creates it for (a `vendorUserId` / `teamId` on create). Return that as a creation context for admins.
- [ ] Optional: allow `ADMIN` on `GET /api/master-trek/vendor`, so both use one list.

## 3. Experience role + trek role (later)

A vendor can hold an experience role and, after an approved upgrade, a trek role, and the profile shows both. Today `VendorProfile.vendorType` holds a single role.

- [ ] Model more than one role per vendor (for example `trekRole` and `experienceRole`, or `vendorTypes VendorType[]`), keeping each role's verification status separate.
- [ ] A **trek role upgrade request**: the vendor asks for a trek role, uploads that role's required certificates (document rules), staff approve or reject it; approval adds the trek role without removing the experience role.
- [ ] Trek access (§1) reads the trek role; experience features read the experience role.
- [ ] Return both roles on the vendor's profile and the public guide profile.

## 4. Access follows the role

- [ ] Keep trek access tied to the approved **role**, not to certificates added later (a Trek Leader who uploads an AMC does not reach Difficult treks without a role change).

**Done when** an Experience Organiser can't create a trek package, a Trek Leader can create one on a Moderate trek but not a Difficult one, a team's level ignores experience-role members, and an admin can create a package on any trek.
