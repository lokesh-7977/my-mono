# Faster public pages — backend checklist

**Status:** Open: hosting and measuring only (§1, high priority). The code changes (§2 to §4) are done. In development the trek page takes 4.5 to 6 seconds to appear, nearly all of it waiting for the API; production should be much faster, but has not been measured.

**Audience:** Backend team.

**Product context:** the case study in [`../frontend-integration-checklist.md`](../frontend-integration-checklist.md) §9. The website's own part (asking twice, waiting for Featured Treks) is fixed.

---

## Where the time goes

Measured 2026-12-17 on a development machine with the database in the cloud. Times vary by a second or more between runs.

| Endpoint | Time | Size |
|---|---|---|
| `GET /api/master-trek/public/slug/{slug}` | 2.2 to 3.8 s | 56 KB |
| `GET /api/package/master-trek/{masterTrekId}` | 2.0 to 2.7 s | 3 KB |
| `GET /api/package/public/{id}` | 2.5 to 3.1 s | 21 KB |
| `GET /api/location/slug/{slug}` | 2.0 to 2.5 s | 13 KB |
| `GET /api/master-trek/public/featured` | 0.8 to 1.5 s | 3 KB |
| For comparison, `getMyActivitiesService` (vendor portal) | 0.3 to 0.5 s | 2 KB |

One tiny query takes about **140 ms**, all of it travel: MongoDB itself answers in 0 to 3 ms, using its indexes (checked with `explain` on the trek, its packages and their departures). The queries are fine, and nothing pointed to the free tier. The developer's connection was slow too (about 120 ms to any server, with a VPN on), so **these times are worse than a deployed API's**.

What matters is how many queries run **one after another**. Prisma loads each `include` on MongoDB with a query of its own: the main trek query alone is 9.

## 1. Host the API next to the database

The Atlas cluster is in **Mumbai** (AWS `ap-south-1`).

- [ ] Host the production API in Mumbai too. A trip should then take a few milliseconds, which helps every endpoint at once. In another region the delay stays, however good the code is.
- [ ] Measure the endpoints above there, with `pnpm --filter api measure:public --base=https://<api> --location=<slug>` from a machine in the same region (2026-12-19; it only reads). Was: measure them before and after the items below. They matter less once trips are short, but each one still saves work.

## 2. Send less with a trek

- [x] `GET /api/master-trek/public/slug/{slug}` stops returning `packages`. They are 39 of the 56 KB (3 packages with 45 departures for Triund), and grow with every vendor and date. The website doesn't read them: its cards come from `GET /api/package/master-trek/{masterTrekId}`.
- [x] `startingPrice` and `currency` stay. Work them out from the price fields of the open departures only (`getMasterTrekBySlugUser`, `getMasterTrekBySlugUserService`).

## 3. Let the website ask for a trek and its packages together

The website has to wait for the trek to learn its id, and only then can ask for its packages. That adds 2 seconds or more.

- [x] `GET /api/package/master-trek/{masterTrekId}` also accepts the trek's slug, so both requests can start at once. Tell the frontend when it ships.

## 4. Run independent queries at the same time

- [x] `getPublicPackageDetailService`: the guide profile, booking counts and location context don't depend on each other, but run in turn. Use `Promise.all`.
- [x] `getLocationContextService` reads the same location twice: once itself and again inside `resolveLocationAncestors`. Pass the loaded one on.
- [x] `listTrekPackagesService` checks that the trek exists before it starts the listing. Run both together, and still answer 404 when there is no such trek.
- [x] `getBookingCounts` reads the bookings of every package on each request, to find the most popular ones. Keep the result in memory for a few minutes.

**Done when**, with the API and the database in the same region, each endpoint above answers in under 300 ms, and the trek response no longer contains `packages`.
