# Create package (vendor wizard) — backend checklist

**Status:** Open: only the report of old packages with child prices must still be run (§13). The rest shipped, on 2026-12-11 and 2026-12-19 (see [`../done/package/package-create-checklist.md`](../done/package/package-create-checklist.md)).

**Audience:** Backend team and product.

**Product context:** [`../../context/package/package-creation.md`](../../context/package/package-creation.md).

---

## 13. Who can join, and child prices (high priority)

**Product context:** [`package-creation.md`](../../context/package/package-creation.md) §4.

The fields shipped on 2026-12-19. What is left is for packages saved before then.

- [ ] Existing packages are `ADULTS_ONLY`. Run `pnpm --filter api report:child-prices` on production: it lists those with a child price on a departure, so staff can ask the vendors for the child ages. Their old child prices may stay when the departure is edited.

**Done when** every package that already had child prices has its child ages.
