# Create package (vendor wizard) — backend checklist

**Status:** Open (§13): the report of old packages with child prices, and starting prices that count only adults. The rest shipped, on 2026-12-11 and 2026-12-19 (see [`../done/package/package-create-checklist.md`](../done/package/package-create-checklist.md)).

**Audience:** Backend team and product.

**Product context:** [`../../context/package/package-creation.md`](../../context/package/package-creation.md).

---

## 13. Who can join, and child prices (high priority)

**Product context:** [`package-creation.md`](../../context/package/package-creation.md) §4.

The fields shipped on 2026-12-19. What is left is for packages saved before then.

- [ ] Existing packages are `ADULTS_ONLY`. Run `pnpm --filter api report:child-prices` on production: it lists those with a child price on a departure, so staff can ask the vendors for the child ages. Their old child prices may stay when the departure is edited.

**Done when** every package that already had child prices has its child ages.

**Starting prices show what an adult pays** (product decision, 2026-12-21)

A trek or package "from" price must not count child prices: a trek with adults at ₹999 and children at ₹799 shows "from ₹799", which is wrong for most trekkers. Children's prices appear only once children are added to a booking.

- [ ] `scheduleDisplayPrice` in `apps/api/src/utils/starting-price.ts`: a departure's single price, else its **adult** price. Leave the child price out. This changes every `startingPrice`: the trek page, the package page, trek and package cards, the location page's treks, the vendor's public profile, and the price filters and sort.
- The website already shows the adult price where it has the departures (the package page and Popular Upcoming Departures, 2026-12-21); everywhere else it shows `startingPrice` as sent.
