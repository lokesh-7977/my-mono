# Teams: personal and team accounts

**What this is:** how teams work for vendors: a vendor can create or join teams, and then acts either as **themselves** or as **a team**. Which account they act as decides who owns a package and which treks they can build it on.

**Status:** product context (2026-12-11). Not built in the admin yet: packages are always the vendor's own for now. Where the API differs, see [`../../checklists/team/team-accounts-checklist.md`](../../checklists/done/team/team-accounts-checklist.md).

**Related:** [`../package/trek-access-rules.md`](../package/trek-access-rules.md) (which treks each role can offer), [`../onboarding/document-rules.md`](../onboarding/document-rules.md) (certificates per role).

---

## 1. Two kinds of account

Every vendor has a **personal account**. A vendor can also **create a team**, or be **invited** into one. From then on they belong to several accounts:

```
Mriganka (Local Trail Guide)
├── Personal account          packages owned by Mriganka
└── Team "Himalaya Trails"    packages owned by the team
    ├── Mriganka   (owner, Local Trail Guide)
    └── Priya      (member, Mountaineer)
```

- The **avatar button** in the top bar shows which account is active and switches between them (personal, then each team).
- Whatever the vendor does belongs to the **active account**: a package created from the personal account is the vendor's own; created from a team account, it belongs to the team.

## 2. Why teams: combining qualifications

Think of a party in a role-playing game. A weak member can found a party, but alone they can only take low-level quests; once a strong member joins, the party can take the hardest ones.

Teams work the same way. A **team's level is its best trek-role member's level** ([trek access §2](../package/trek-access-rules.md)):

| Account | Treks it can offer |
|---|---|
| Mriganka, personal (Local Trail Guide) | Easy |
| Team "Himalaya Trails" (best member: Priya, Mountaineer) | Easy, Moderate, Difficult, Pro |

So Mriganka can't create a Pro trek package from their personal account, but can from the team account, because the team employs a Mountaineer.

This matters most for **businesses**: someone running a travel agency may hold no certificates themselves, but can form a team and employ certified professionals to run the treks.

Only **trek-role** members count toward a team's trek level; experience-role members don't ([trek access §1](../package/trek-access-rules.md)).

## 3. Rules

| Topic | Rule |
|---|---|
| Who can create a team | Any approved vendor |
| Joining | By invitation from the team; the invited vendor accepts or rejects |
| Ownership | A package belongs to the account it was created from: the vendor (`teamId` empty) or the team (`teamId` set) |
| Team packages | **Every active member** may create and edit the team's packages, at the team's level, whatever their own role (decided 2026-12-11). A Local Trail Guide acting as a team with a Mountaineer can create a Pro trek package |
| Team level | The best trek-role member's level, recalculated when members join or leave |
| Level drops below a published package | The team **stops taking bookings** for that package, and can't add departures to it, until it qualifies again (decided 2026-12-16). An under-qualified team leading trekkers is a safety risk. Packages it still qualifies for are not affected. The package stays visible, marked "Not taking bookings" |
| Trekkers already booked when the level drops | The team gets a fixed time, always ending before the departure, to find a qualified member. Otherwise the departure is cancelled with a **full refund** (decided 2026-12-16) |
| Admin-created package | Belongs to the admin who created it (confirmed 2026-12-16) |
| Personal level | The vendor's own trek role, regardless of their teams |
| Switching | The avatar button; the active account is remembered between visits and devices (`/api/team/active-account`) |

## 4. How the admin will apply it

- The top bar's avatar menu lists the personal account and the vendor's teams, and switches the active account.
- Create package: the trek picker uses the **active account's** level (personal: the vendor's role; team: its best trek-role member), and the draft is created with `teamId` when a team is active.
- Lists (my packages, bookings, dashboard) show the active account's data only.

**Today:** there is no switcher, and every package is created as the vendor's own (no `teamId`). The trek picker uses only the vendor's own role.

## 5. Open questions

1. ~~Within a team, who may create and edit team packages?~~ Decided: every active member (§3).
2. ~~What happens when a team's level drops?~~ Decided (§3). The team gets 7 days, ending at least 24 hours before the start; both are settings of the API (2026-12-19).
3. Is a team approved by staff before it can publish packages, or only its members?
4. On a team package, which guide is shown to trekkers: the team, or the member who leads each departure?
