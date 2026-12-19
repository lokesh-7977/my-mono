# Popular Upcoming Departures — backend checklist

**Status:** Implemented (2g on 2026-12-19).

**Audience:** Backend team.

**Scope:** `GET /api/package/upcoming-departures`, used by the homepage carousel "Popular Upcoming Departures".

**Related:** [`../master-trek/trek-packages-listing-checklist.md`](../master-trek/trek-packages-listing-checklist.md) — the per-trek listing already returns most of the card fields asked for here.

---

## 1. What the UI needs

One card per package, at its next open departure:

```
[image]                              ★ 4.8
28 km • 5 Days • 14,000 ft
Manali: Hampta Pass Trek with Travel Leaders
📍 Hampta Pass Trek
(avatar) Rishabh Singh          Starting from ₹6,500/trekker
```

The card links to the package page, `/trek/{trekSlug}/{packageId}`. The leader's name links to `/host/{hostId}` where the leader is an approved vendor, as on the package page.

## 2. Current situation

The endpoint (`findUpcomingDepartures` in `apps/api/src/repositories/package.repository.ts`) returns open, published, public schedules that start today or later and have seats left, sorted by `startDate` ascending, `limit` 1–20. Each row has the package id and title, image, location, difficulty, duration, dates, prices, currency, seats and the trek leader's id, name and avatar.

Gaps against the card:

| # | Gap | Effect today |
|---|-----|--------------|
| 2a | No **master trek slug** (the existing `MasterTrek.slug`, e.g. `hampta-pass-trek`; packages have no slug and need none) | Cards are not clickable: the package page URL is `/trek/{masterTrekSlug}/{packageId}`. **Highest priority.** |
| 2b | No master trek **name** | The "📍 Hampta Pass Trek" line is not shown. |
| 2c | No **distance** or **max altitude** | The meta line shows only the duration. |
| 2d | No **rating** | The rating badge is not shown. |
| 2e | No `hostId` on `trekLeader` | The leader's name cannot link to the host page. |
| 2f | **One row per schedule** | A package with several open dates shows up several times in the carousel. |
| 2g | **"Popular"** is not used | Rows are sorted by date only. The heading says "Popular". |

## 3. Proposed changes

- [x] **2a, 2b:** add `masterTrek: { id, slug, name }` to each row. `masterTrekId` can stay for compatibility.
- [x] **2c:** add `distanceKm` (package's own, falling back to the trek's) and `maxAltitude` in metres (the trek's), the same as `GET /package/master-trek/{id}` returns.
- [x] **2d:** add `rating: number | null` (package average), `null` until reviews exist.
- [x] **2e:** add `trekLeader.hostId`, set only for approved vendors, the same rule as the package detail response.
- [x] **2f:** return one row per package, at its earliest open departure. `limit` then counts packages.

## 4. Proposed response row

```ts
{
  scheduleId: string;
  packageId: string;
  title: string;                 // package title, falling back to the trek name
  image: string | null;
  masterTrek: { id: string; slug: string; name: string };
  difficulty: "EASY" | "MODERATE" | "DIFFICULT" | "EXTREME" | null;
  durationDays: number | null;
  distanceKm: number | null;
  maxAltitude: number | null;    // metres
  rating: number | null;
  startDate: string;             // ISO
  endDate: string;               // ISO
  price: number | null;          // rupees
  currency: string;
  availableSeats: number;
  trekLeader: { id: string; hostId: string | null; name: string | null; avatarUrl: string | null };
}
```

Existing fields not listed (`packageTitle`, `location`, `adultPrice`, `childPrice`, `maxParticipants`) can stay; the frontend ignores them.

## 5. Open questions for backend and product

1. **What does "popular" mean?** Either keep "soonest first" and rename the section "Upcoming Departures", or rank by bookings within a window (for example, departures in the next 60 days, ordered by confirmed bookings, then date).
2. **Seats:** should departures that are almost full (for example, under 20% of seats left) rank higher or show an "Almost Full" tag? The package listing already computes that tag.

## 6. Frontend status

`apps/web/components/home/upcoming-departures.tsx` shows the first 8 rows exactly as returned, with title, image, duration, price and trek leader. Cards render without a link. As each field in section 3 ships, the frontend adds it to the card (`apps/web/lib/upcoming-departure-cards.ts`); no other change is needed.

## 7. Housekeeping (comments only)

The implemented checklists moved from `apps/docs/checklists/{location,master-trek,package}/` to `apps/docs/checklists/done/…`. API source comments still point at the old paths, for example in `apps/api/src/services/trek-card.service.ts` and the `*.test.ts` file headers. Update them to `apps/docs/checklists/done/…` when convenient:

```sh
grep -rln "docs/checklists/\(location\|master-trek\|package\)" apps/api/src \
  | xargs sed -i 's#docs/checklists/\(location\|master-trek\|package\)#docs/checklists/done/\1#g'
```

## Resolution (backend, 2026-12-10)

2a-2f ship as in §4: one row per package at its earliest open departure, with `masterTrek`, `distanceKm`, `maxAltitude`, `rating` and `trekLeader.hostId`, paged by cursor. The §7 comment paths now point at `docs/checklists/done/…`.

## 2g. What "popular" means (shipped 2026-12-19)

- [x] `GET /api/package/upcoming-departures?sort=popular` ranks packages by confirmed bookings on departures in the next 60 days, then by date. The default stays `soonest`, so the homepage is unchanged until it sends `sort=popular`.
- [x] Each card has `almostFull` (5 seats or fewer, the rule of the "Almost Full" tag). Almost full departures don't rank higher.
- [x] Departures that staff are deciding to cancel are left out; a team package without a qualified guide has `takingBookings: false` and `bookingBlockReason`.

Decided by the backend, easy to change: the 60 days and the 5 seats are constants.
