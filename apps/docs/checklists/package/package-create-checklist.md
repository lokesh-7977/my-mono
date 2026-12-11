# Create package (vendor wizard) — backend checklist

**Status:** Open. Only decisions are left; the rest shipped on 2026-12-11 (see [`../done/package/package-create-checklist.md`](../done/package/package-create-checklist.md)).

**Audience:** Backend team and product.

**Product context:** [`../../context/package/package-creation.md`](../../context/package/package-creation.md).

---

## 4. Single-day treks

- [ ] Decide how the public package page and the cards show duration for single-day treks ("6 hours" instead of "1 day"). The API returns `durationHours` and `itineraryType` next to `durationDays`; the derived duration tag still says "1 Day".

## 6. Itinerary details

- [ ] Decide whether `distanceKm` and `altitude` stay required on every day (they are today).
- [ ] Altitude unit: confirm metres (the vendor portal shows feet on trek cards and converts).
