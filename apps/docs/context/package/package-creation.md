# Creating a package: product decisions

**What this is:** how a vendor builds a trek package in the vendor portal's (`apps/admin`) "Add new package" wizard (`/treks/new`), and why. Decisions taken on 2026-12-11.

**Related:** [`trek-access-rules.md`](./trek-access-rules.md) (which treks a vendor may pick), [`../team/team-accounts.md`](../team/team-accounts.md) (personal and team packages), [`departure-scheduling.md`](./departure-scheduling.md) (dates, seats and cancelling). Where the API differs: [`../../checklists/package/package-create-checklist.md`](../../checklists/package/package-create-checklist.md).

---

## 1. The flow

```
Select Trek ─► Basics ─► Itinerary ─► Inclusions ─► Pricing ─► Published ··► Departures (any time later)
   │                                                             │             │
   │                                                             │             └─ makes it bookable
   │                                                             └─ live: trekkers can find it and enquire
   └─ creates the draft package (POST /api/package), owned by the vendor (teams later)
```

Each step saves to the draft as the vendor continues, so a draft can be left and resumed. Once the mandatory steps are done the package is **published**, even without departures (decided 2026-12-11): trekkers can find it and **enquire**, and the vendor adds departures later to make it bookable.

## 2. Master trek vs package

A **master trek** is staff's description of a trail: its difficulty, an approximate distance, its region, and one or more **routes** with template days. A **package** is one vendor's offer on that trek: their own itinerary, photos, inclusions, price and departures.

| Field | Source | Vendor can change? | Why |
|---|---|---|---|
| Difficulty | Master trek | **No** (locked) | It decides who may offer the trek ([trek access](./trek-access-rules.md)); a vendor must not relabel a Pro trek as Easy |
| Region / location | Prefilled from the master trek | Yes | A trail can cross a state border; the vendor may name a specific place or town |
| Distance | Prefilled from the master trek | Yes | The trek's distance is approximate across its routes; the vendor gives their trail's exact figure |
| Title, intro, gallery | Vendor | Yes | |

In most cases vendors keep the prefilled region and distance.

## 3. Itinerary: the route is a template, not a rule

A master trek's routes are a **rough estimate**, averaged from what many professional mountaineers reported. Real trails vary: "Via Sangla" can be a 2-, 3- or 4-day trek depending on the trail a professional chooses. Restricting vendors to the template would spread misinformation, so:

- **Templates are optional.** The vendor can start from one of the trek's routes (its days are copied in as a starting point; typing a 15-day itinerary by hand is a chore) **or start from scratch**.
- **The itinerary is the vendor's own.** They can edit every day, add and remove days (4 template days can become 6), and rewrite them entirely. Nothing compares the package with the route.
- **Vendors can't create new routes** on the master trek. A trail that differs is described in the package's own itinerary.
- **The package's duration follows its itinerary** (a 6-day itinerary is a 6-day package).

### Each itinerary item

- **Multi-day treks:** one item per day (Day 01, Day 02…).
- **Single-day treks:** the trek's duration is in **hours**, and the items are **timed stops** through the day (06:00 start, 09:30 summit, 12:00 lunch…), not "Day 01, Day 02".
- One photo per item. Distance and altitude are numbers. Start and end location are optional.

## 4. Highlights, who can join, and prices

**Highlights** (in the Inclusions step) are optional: up to 6 short lines (160 characters each) on what makes this package special. They show on the package's page, and the section is hidden when there are none. They are the vendor's own, separate from the master trek's highlights.

**Pricing** is the last step (decided 2026-12-17). It has three parts:

| Part | Choices |
|---|---|
| **Guest eligibility** | Adults only, adults and children, or all ages |
| **Child requirements** | The minimum and maximum child age, asked for "adults and children" only. They start at 5 and 18. |
| **Pricing** | The same price for everyone, different prices for adults and children, or children join for free. Adults only has one price. |

- It tells trekkers whether a trek is **child friendly**: the website offers children only where the vendor allows them.
- A **child** is anyone within those ages, both included; anyone older is an adult. With "all ages", a child is up to 18. The default is adults only, so no trek is open to children by accident.
- Children always come with an adult: a booking needs at least one. So the form doesn't ask. The trekker confirms, when adding the first child, that they are the children's legal guardian, will be with them, and that they meet the ages.
- The **prices and the group size are estimates** that **prefill each new departure**. Every departure still has its own, so a vendor can often just pick dates, save and publish. They can stay empty, unless children pay differently.

The API stores only one price and the group size today; the rest waits for [`package-create-checklist.md`](../../checklists/package/package-create-checklist.md) §13.

## 5. Who owns the package

For now every package is the vendor's own. Packages for a team come with team accounts ([`../team/team-accounts.md`](../team/team-accounts.md)).
