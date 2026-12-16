# Team accounts — backend checklist

**Status:** Open. §6 is a **trekker safety** rule and comes first; §3 is optional. Everything else shipped on 2026-12-11 (see [`../done/team/team-accounts-checklist.md`](../done/team/team-accounts-checklist.md)).

**Audience:** Backend team.

**Rule:** [`../../context/team/team-accounts.md`](../../context/team/team-accounts.md) §3, [`../../context/package/trek-access-rules.md`](../../context/package/trek-access-rules.md) §3.

---

## 6. Under-qualified teams must not take bookings (high priority)

**Correction (2026-12-16):** this replaces "published packages above the new level stay published". If a team loses the member who qualified it for a trek and keeps taking bookings, trekkers are put at risk.

Example: a Local Trail Guide and a Mountaineer publish a Pro trek. The Mountaineer leaves. The team's level is now Easy, but the Pro trek can still be booked.

Today the team's level is checked only when a package is created or published. Leaving or removing a member, opening a departure, booking and paying don't check it.

- [ ] **Check at booking time.** `POST /api/booking` and the payment step refuse a team package when the team's **current** level is below the trek's difficulty (`teamMaxDifficulty` against the master trek). Checking at that moment covers every cause: a member left, was removed, lost their approval or had their account deactivated.
- [ ] **No new departures.** Creating or opening a departure is refused in the same case.
- [ ] **Show it.** Package lists, the public detail page and the team's package list return that the package isn't taking bookings, so the web app hides **Book Now** and the team sees why ("Needs a Mountaineer").
- [ ] **Warn first.** Removing a member, or a member leaving, returns the published packages the team would no longer qualify for, so the portal can ask for confirmation. Notify the team owner and staff once it happens.
- [ ] **Recovers by itself.** When a qualified member joins, bookings open again without republishing.
- [ ] Packages the team still qualifies for are not affected.

- [ ] **The package stays visible**, marked "Not taking bookings", so the team keeps its page and reviews.
- [ ] **Trekkers who already booked.** The team gets a fixed time to find a qualified member. If it qualifies again in time, the bookings stand. If not, the affected departures are cancelled and every trekker gets a **full refund**, whatever the normal cancellation terms. Tell the team and staff when the time starts, and trekkers if their departure is cancelled.
- [ ] The deadline must always fall **before the departure starts**: an under-qualified team never leads a booked trek, even when the departure is sooner than the normal time limit.

**Still to set:** how long the team gets. Keep it a setting, so it can change without a release.

**Decision log**

| Date | Decision |
|---|---|
| 2026-12-11 | Backend: published packages stay published when the level drops. **Rejected** |
| 2026-12-16 | Product: an under-qualified team takes no new bookings, payments or departures for that trek until it qualifies again |
| 2026-12-16 | Product: the paused package stays visible, marked "Not taking bookings" |
| 2026-12-16 | Product: existing bookings get a fixed time for the team to find a qualified member, then cancellation with a full refund |
| 2026-12-16 | Product: a package created by an admin belongs to that admin (confirms the backend's choice) |

**Done when** the Mountaineer in the example leaves and the Pro trek can't be booked, paid for or given new departures, the team's Easy treks still can, and everything reopens when another Mountaineer joins; if none joins in time, the booked departures are cancelled and fully refunded.

## 3. Account switcher

- [ ] Optional: remember the active account server-side (for example on the session), if it should follow the vendor across devices. Otherwise the admin keeps it locally.
