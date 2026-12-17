# A package's departures on the website — backend checklist

**Status:** Open. Not urgent: the booking calendar works today without it.

**Audience:** Backend team.

**Product context:** [`../../context/package/departure-scheduling.md`](../../context/package/departure-scheduling.md).

---

## 1. Send departures in pages

**Why.** The booking calendar (`apps/web/components/trek/package-details/schedule-calendar-dialog.tsx`) shows six months and a "Load more dates" button. `GET /api/package/public/{id}` returns **every** open departure, so the button only reveals dates the page already has. For Triund, 39 departures are more than half of the response (12 of 21 KB), and a package can have one for each day of the year.

- [ ] `GET /api/package/public/{id}/departures?from=2027-01-01&months=6`, without a login. Returns the open departures with seats left that start in those months, soonest first, with the fields `schedules` has today. `from` defaults to today; at most 12 months per request.
- [ ] It also returns `nextFrom`: the first month after the range that has a departure, or `null` when there are no more. The website hides the button on `null` and can skip empty months.
- [ ] `GET /api/package/public/{id}` returns only the first six months in `schedules`, counted from the first open departure, with the same `nextFrom`. `startingPrice` still looks at **all** open departures.
- [ ] Leave out departures whose booking end date has passed, in both. They are returned today, and booking then refuses them.

**Ship the endpoint first**, then the website change, and shorten `schedules` last: until then the website needs the full list.

**Done when** "Load more dates" loads the next six months from the API, and a package with a year of daily departures opens as fast as one with five.
