# A package's departures on the website — backend checklist

**Status:** Implemented (2026-12-19) except the default of six months, left in [`../../package/public-departures-checklist.md`](../../package/public-departures-checklist.md).

**Audience:** Backend team.

**Product context:** [`../../../context/package/departure-scheduling.md`](../../../context/package/departure-scheduling.md).

---

## Shipped by 2026-12-19 (moved from the open checklist on 2026-12-21)

### 1. Send departures in pages

- [x] `GET /api/package/public/{id}/departures?from=2027-01-01&months=6`, without a login. Returns the open departures with seats left that start in those months, soonest first, with the fields `schedules` has today. `from` defaults to today; at most 12 months per request.
- [x] It also returns `nextFrom`: the first month after the range that has a departure, or `null` when there are no more. The website hides the button on `null` and can skip empty months.
- [x] `GET /api/package/public/{id}?months=6` (1 to 12) returns only those months in `schedules`, with `nextFrom` (2026-12-19). Without `months` it still returns every departure, as the website needs them today.
- [x] Leave out departures whose booking end date has passed, in both. They are returned today, and booking then refuses them.

### Checked (2026-12-21)

`GET /api/package/public/{id}/departures?months=6` returns `schedules` and `nextFrom` (the Triund package: next dates from 2027-06-01). Its envelope has no `statusCode`, unlike the other endpoints; the website reads only `data`, so it works.
