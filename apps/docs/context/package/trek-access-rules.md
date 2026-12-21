# Trek access: who can build packages on which treks

**What this is:** the rule that decides who may build a package on a master trek, and on which treks, in the admin "Add new package" flow (`/treks/new`, Select a Trek). Treks above the vendor's level show as **Locked**.

**Source of truth in code:** [`apps/admin/components/trek/trek-create/trek-access.config.ts`](../../../admin/components/trek/trek-create/trek-access.config.ts). Change a rule there, then update this doc.

**Builds on:** [`../onboarding/document-rules.md`](../onboarding/document-rules.md), which lists the certificates each role must upload during onboarding.

**Backend:** where the API differs today, see [`../../checklists/package/trek-access-checklist.md`](../../checklists/done/package/trek-access-checklist.md). The plan is for staff to manage this rule later, so the config is shaped like an API response.

---

## 1. Two kinds of roles

| Kind | Roles | Builds packages on master treks? |
|---|---|---|
| **Trek roles** | Local Trail Guide, Trek Leader, Mountaineer | Yes, up to the role's level (§2) |
| **Experience roles** | Experience Organiser, Activity Host, Camp Operator (and future experience roles) | **No.** They will create *experiences* instead (from a simple stroll or a historic tour such as the Taj Mahal, to specialised activities such as bungee jumping), each with its own certificate requirements. Not built yet |
| **Admin** (staff) | `ADMIN` | Yes, every trek |

An experience-role vendor who wants to run treks **requests a trek role upgrade**. If staff approve it, the vendor holds **both** roles (for example Activity Host + Trek Leader), and their profile shows both. Their trek access then follows the trek role.

## 2. Trek role levels

Access follows the **role**, not certificates uploaded later. Each trek difficulty requires certificates, and a trek role reaches a difficulty when its onboarding requires all of them:

| Trek difficulty | Certificates required |
|---|---|
| Easy | Identity Proof |
| Moderate | Identity Proof, **Basic Mountaineering Course (BMC)** |
| Difficult | Identity Proof, **Advanced Mountaineering Course (AMC)**, **Search and Rescue**, **Wilderness First Aid** |
| Pro | Same as Difficult |

Which gives, one to one:

```
Trek role            Certificates (onboarding)                           Can offer
──────────────────────────────────────────────────────────────────────────────────────────────
Local Trail Guide    Identity                                            Easy
Trek Leader          Identity, BMC                                       Easy, Moderate
Mountaineer          Identity, BMC, AMC, Search and Rescue, WFA          Easy, Moderate, Difficult, Pro
Admin                —                                                   Everything
Experience roles     (their own)                                         Nothing
```

A level includes every easier one: a Mountaineer can offer Easy and Moderate treks too.

## 3. Teams

A vendor acts either as **themselves** or as **a team** they belong to, and access follows the **active account**: personal uses the vendor's own trek role; a team uses its **best trek-role member's** level (experience-role members don't count). So a Local Trail Guide can't offer a Pro trek personally, but can from a team that employs a Mountaineer. The full model is in [`../team/team-accounts.md`](../team/team-accounts.md).

The level is not only checked when a package is created. If a team's level **drops below** a trek it already published (for example its only Mountaineer leaves), it must stop taking bookings for that package until it qualifies again (decided 2026-12-16; not enforced by the API yet, see [`../../checklists/team/team-accounts-checklist.md`](../../checklists/done/team/team-accounts-checklist.md) §6).

Teams aren't built in the admin yet: every package is the vendor's own, and the select step uses only the vendor's own role.

## 4. How the admin applies it

- `TREK_ROLES` lists the trek roles; any other role gets no trek access.
- The select step uses the active account's level; today that is always the vendor's own role.
- `TREK_ACCESS` maps each difficulty to certificate keys (`IDENTITY`, `BMC`, `AMC`, `SEARCH_AND_RESCUE`, `WILDERNESS_FIRST_AID`: the keys of `REQUIRED_DOCUMENTS` in `certificate.config.ts`). A trek role's level comes from the documents its onboarding requires (`requirementsFor(role)`), so the two rule sets can't drift apart.
- Admins get every trek (`ADMIN_MAX_DIFFICULTY`) and read the staff trek list (`GET /api/master-trek?status=ACTIVE`), since the vendor list is VENDOR only.
- A locked trek can't be selected and says what it needs, for example "Difficult treks need Advanced Mountaineering Course (AMC), Search and Rescue, Wilderness First Aid." An experience-role vendor is told trek packages are for trek roles.
- Until the vendor's creation contexts load, nothing is shown as locked and Select waits.

## 5. How to change a rule

| Change | Edit in `trek-access.config.ts` |
|---|---|
| A difficulty needs another certificate | Add its key to that difficulty's `requires` (it must exist in `REQUIRED_DOCUMENTS`) |
| A role should reach a higher level | Make its onboarding require the certificates (`certificate.config.ts`), or lower the level's `requires` |
| A new trek role | Add it to `TREK_ROLES` and give it required documents in `certificate.config.ts` |
| A new difficulty | Add it to `DIFFICULTY_ORDER`, `DIFFICULTY_LABEL` and `TREK_ACCESS` (and the `Difficulty` enum in the schema) |

Then update the tables above.

## 6. Shape for an admin-managed rule

When staff manage it, one endpoint could return the rule, for example `GET /api/package/trek-access`:

```jsonc
{
  "trekRoles": ["LOCAL_TRAIL_GUIDE", "TREK_LEADER", "MOUNTAINEER"],
  "difficulties": ["EASY", "MODERATE", "DIFFICULT", "PRO"],
  "access": {
    "EASY":      { "requires": ["IDENTITY"] },
    "MODERATE":  { "requires": ["IDENTITY", "BMC"] },
    "DIFFICULT": { "requires": ["IDENTITY", "AMC", "SEARCH_AND_RESCUE", "WILDERNESS_FIRST_AID"] },
    "PRO":       { "requires": ["IDENTITY", "AMC", "SEARCH_AND_RESCUE", "WILDERNESS_FIRST_AID"] }
  }
}
```

The admin would fall back to its built-in config if the request fails. Certificate keys must match the document rules, so both are edited together.

## 7. Open questions

1. Should Difficult and Pro differ later (for example Pro also needing an expedition certificate)? Today they need the same set.
2. ~~Trek role upgrade: what does the request contain, and who approves it?~~ Decided (2026-12-19): the role's required certificates that staff have not approved before; staff approve it.
