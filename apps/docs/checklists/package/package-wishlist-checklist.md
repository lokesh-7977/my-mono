# Package wishlist — backend checklist

**Status:** Open (2026-12-11).

**Audience:** Backend team.

**Backend implementation:** Any authenticated role can save or remove a public package. Wishlist reads hide unpublished packages and restore their saved state if they are republished. No per-user cap is applied. The public upcoming-departures carousel can hydrate hearts with `GET /api/wishlist/ids`. Apply the Prisma schema to the target MongoDB environment before deploying the API.

**Scope:** the heart on every package card in `apps/web` (all packages page, trek page, homepage carousels, package detail). A logged-in trekker can save packages and see them later. Today the heart (`apps/web/components/shared/package-card.tsx`) does nothing, and there is no wishlist in the schema or the API.

**Related:** [`all-packages-listing-checklist.md`](./all-packages-listing-checklist.md) (cards that show the heart).

---

## 1. Data

- [ ] New model in `packages/database/prisma/schema.prisma`:

```prisma
model WishlistItem {
  id        String   @id @map("_id")
  userId    String
  packageId String
  createdAt DateTime @default(now())

  user    User    @relation(fields: [userId], references: [id], onDelete: Cascade)
  package Package @relation(fields: [packageId], references: [id], onDelete: Cascade)

  @@unique([userId, packageId])
  @@index([userId, createdAt])
}
```

- [ ] One row per user and package (the unique index makes saving twice harmless).

## 2. Endpoints (logged in, any role)

- [ ] `PUT /api/wishlist/{packageId}` — save. Idempotent: 200 whether or not it was already saved. 404 if the package doesn't exist or isn't `PUBLISHED` + `PUBLIC`.
- [ ] `DELETE /api/wishlist/{packageId}` — remove. Idempotent: 200 (or 204) even if it wasn't saved.
- [ ] `GET /api/wishlist` — the user's saved packages, newest first, as the **same package card** as the listings (with `isWishlisted: true`), paginated (`limit` max 20, `nextCursor`, `hasNextPage`). Packages that were unpublished since are either left out or returned with a flag (`available: false`) — decide (§4).
- [ ] Optional: `GET /api/wishlist/ids` — just the saved package ids, so the web app can fill every heart on a page from one small call (useful for carousels that are cached without user data).

## 3. `isWishlisted` on package cards

- [ ] Every public package list and the package detail accept an optional login (`optionalAuthMiddleware`, already in `middlewares/auth.middleware.ts`) and return `isWishlisted` per card: `true`/`false` when logged in, `false` (or absent) when not. One query per page (`packageId in [...]`), not one per card.
- [ ] Lists that are cached publicly (homepage carousels) can skip this and let the web app use `GET /api/wishlist/ids` instead — say which ones.

## 4. Open questions

1. Unpublished or deleted packages in a wishlist: hide them, or show them greyed out ("No longer available")? `onDelete: Cascade` removes rows for deleted packages either way.
2. Should vendors (role `VENDOR`) be able to wishlist too, or trekkers only?
3. A limit per user (for example 200), to stop abuse?
4. Later: notify the user when a saved package adds a departure or drops its price? (Out of scope now; the model allows it.)

## 5. Frontend plan

- Logged out: clicking the heart opens the login modal, then saves after login.
- Logged in: the heart toggles at once (optimistic) and calls `PUT` / `DELETE`; it rolls back and shows a toast if the call fails.
- A "Wishlist" page (from the account menu) lists `GET /api/wishlist` with the same cards.

**Done when** a logged-in trekker can heart a package on the all packages page, reload and still see it filled, find it on their wishlist page, and remove it from either place.
