# Trek access — backend checklist

**Status:** Implemented (2026-12-11) except §3, left in [`../../package/trek-access-checklist.md`](../../package/trek-access-checklist.md).

**Audience:** Backend team.

**Rule:** [`../../../context/package/trek-access-rules.md`](../../../context/package/trek-access-rules.md).

---

- [x] **§1 Experience roles get no trek access.** Package creation answers 403 "Trek packages are for Local Trail Guides, Trek Leaders and Mountaineers"; `GET /api/package/creation-contexts` gives them no individual context.
- [x] **§1 Teams count only trek-role members.** A team's level is its best approved trek-role member's; a team without one gets no context and can't create (or publish) trek packages.
- [x] **§1 Levels derived from certificates.** `apps/api/src/utils/vendor-capability.ts` maps each difficulty to the `REQUIRED_DOCUMENTS` labels it needs (`TREK_ACCESS`, as in the admin config); a trek role reaches a difficulty when its onboarding requires all of them. Today: Local Trail Guide Easy, Trek Leader Moderate, Mountaineer Pro.
- [x] **§2 Admins create packages.** Package creation and editing routes allow `ADMIN`, with no difficulty limit. The package belongs to the admin (decided 2026-12-11). `creation-contexts` returns an `INDIVIDUAL` context for admins with `vendorType: null` and `maxDifficulty: "PRO"`. `GET /api/master-trek/vendor` allows `ADMIN`.
- [x] **§4 Access follows the role.** Levels come from the approved `vendorType`, not from certificates uploaded later.

## Resolution (backend, 2026-12-11)

No data migration. A rule change is made in `REQUIRED_DOCUMENTS` / `TREK_ACCESS` (and the admin's `trek-access.config.ts`).
