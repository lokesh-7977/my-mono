# Create package (vendor wizard) — backend checklist

**Status:** Implemented (2026-12-11) except the items left in [`../../package/package-create-checklist.md`](../../package/package-create-checklist.md).

**Audience:** Backend team.

**Scope:** what the vendor portal's "Add new package" wizard (`/treks/new`: Select Trek → Basics → Itinerary → Inclusions) needs from `/api/package/*`. Product context: [`../../../context/package/package-creation.md`](../../../context/package/package-creation.md).

---

- [x] **§1 Read a draft back.** `GET /api/package/{id}` for the package's editors (creator of a personal package, every active member of a team package, ADMIN), any status: status, master trek summary (`id`, `name`, `slug`, `difficulty`, `durationDays`, `durationHours`, `distanceKm`, `maxAltitude`, `locationId`, `coverImageUrl`), basics, ascent/descent, inclusions, `defaultPrice` / `defaultGroupSize`, `routeId` and `route`, `itineraryType`, `itineraryDays`, `scheduleCount` and `missingForPublish`. Field names match the `PATCH` responses.
- [x] **§2 Difficulty is the trek's.** `PATCH /{id}/basics` no longer accepts `difficulty` (dropped if sent); `GET /{id}` returns the master trek's. `POST /` already copied it into the draft. `locationId` and `distanceKm` stay editable, prefilled from the trek.
- [x] **§3 Default price and group size.** `Package.defaultPricePaise` and `defaultGroupSize`, set on `PATCH /{id}/inclusions` as `defaultPrice` (rupees) and `defaultGroupSize` (`null` clears them), returned there and by `GET /{id}`. `POST /{id}/schedules` uses `defaultPrice` as the single price when no price is sent, `defaultGroupSize` as `maxParticipants` when it is missing (400 when neither exists) and `minParticipants` 1.
- [x] **§4 Single-day treks.** `Package.itineraryType` (`MULTI_DAY` | `SINGLE_DAY`), sent on `POST /{id}/itinerary` (default: the route's type, else `MULTI_DAY`; it may differ from the route's). For single-day itineraries `dayNumber` is the stop's order and every stop needs `time` ("HH:MM"), in order; multi-day items refuse `time`. Same model as master trek routes, so a single-day route's template loads unchanged. `Package.durationHours` on `PATCH /basics`; a single-day itinerary counts as 1 day. Cards, lists and the detail page return `durationHours` and `itineraryType`.
- [x] **§5 The route template is optional.** `routeId` is optional on `POST /{id}/itinerary`; without it `Package.routeId` stays null and nothing is prefilled. Days are never compared with the route. `durationDays` follows the itinerary (set on create, add and delete).
- [x] **§6 Optional day fields.** `startLocation`, `endLocation` and `duration` are optional (blank strings are stored as null). Images as `imageMediaIds` (or `imageUrls`): the caller's `ITINERARY_IMAGE` uploads, or photos already on the package or on the trek's route days.
- [x] **§6 Altitude unit.** Metres, documented on the API's day schema; the API and the vendor portal convert to feet for display (confirmed 2026-12-16).
- [x] **§7 Publish without departures.** `POST /{id}/publish` no longer needs a schedule. It needs title, location, duration, difficulty, at least one itinerary day, 5 gallery photos, inclusions or exclusions, a packing list and the fitness and experience requirement; the 400 lists what is missing. Public lists already return such packages with a null price; booking still needs an open departure.
- [x] **§8 Admins.** See the trek access checklist.

## Resolution (backend, 2026-12-11)

Needs `prisma db push`, then `pnpm --filter api db:post-push` (sets `itineraryType` `MULTI_DAY` on existing packages and routes).

**Frontend:** resume from `GET /api/package/{id}`; drop `difficulty` from the Basics payload; send `defaultPrice` / `defaultGroupSize` with Inclusions, then call publish; send `itineraryType` and stop times from the Multi Day / Single Day switch; send media ids from the upload helper.
