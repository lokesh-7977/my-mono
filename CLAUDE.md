# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

pnpm + Turborepo monorepo (pnpm@9, Node >=18). The real product is a trek-booking marketplace backend in `apps/api`; `apps/web` and `apps/docs` are still the untouched Turborepo Next.js starter pages, and `packages/ui` holds only starter stub components.

| Workspace | What it is |
|---|---|
| `apps/api` | Hono REST API (`@hono/zod-openapi`), port 4000 |
| `packages/database` (`@mono/database`) | Prisma 6 schema + generated client, **MongoDB** datasource |
| `apps/web`, `apps/docs` | Next.js 16 / React 19 starters (ports 3000 / 3001) |
| `packages/ui`, `eslint-config`, `typescript-config` | Shared starter packages (`@repo/*`) |

## Commands

From the repo root:

```sh
pnpm install
pnpm dev                          # turbo dev for all apps
pnpm build                        # turbo build (respects ^build deps)
pnpm lint                         # eslint --max-warnings 0 (web, docs, ui)
pnpm check-types
pnpm format                       # prettier on ts/tsx/md
pnpm exec turbo dev --filter=api  # run one workspace
```

API (`apps/api`): `pnpm dev` (tsx watch `src/index.ts`), `pnpm build` (tsc → `dist/`), `pnpm start`.

Database (`packages/database`), run inside that folder:

```sh
pnpm exec prisma generate         # writes client to src/generated/prisma
pnpm exec prisma db push          # MongoDB: no migrations, schema is pushed
pnpm exec tsx prisma/location-seed.ts   # seeds Location from prisma/data/locations_lgd_india.csv
pnpm build                        # tsc → dist/ (what the API imports)
```

No test framework is set up anywhere (the database `test` script is a placeholder that fails).

## Database package

- `src/index.ts` re-exports `./generated/prisma/client.js`; the package's `main` points at `dist/src/index.js`. After schema changes you must `prisma generate` **and** `build` the database package before the API sees new models/enums.
- The API depends on it via `"@mono/database": "file:../../packages/database"` (not `workspace:*`) and imports `PrismaClient` plus Prisma enums (`UserRole`, `VendorType`, `Difficulty`, …) from it. Singleton client lives in `apps/api/src/utils/prisma.ts`.
- Mongo datasource ⇒ IDs are strings; the API generates them with `uuidv7()` in repositories.
- `packages/database/.claude/skills/` contains vendored Prisma skills (prisma-cli, prisma-client-api, etc.) — use them for Prisma questions.

## API architecture (`apps/api/src`)

Each domain (auth, location, master-trek, onboarding, admin-vendor, team, vendor, package, booking, payment, review) is a vertical slice across same-named files:

`routes/X.route.ts` → `controllers/X.controller.ts` → `services/X.service.ts` → `repositories/X.repository.ts`, with `validators/X.validator.ts` (Zod schemas from `@hono/zod-openapi`) and `types/X.ts` (re-exported via `types/index.ts`).

- **Routes**: an `OpenAPIHono` instance per domain; each endpoint uses `createRoute({...})` with full response schemas, `security: [{ bearerAuth: [] }]`, and `middleware: [authMiddleware, requireRole(...)]`; the controller is passed as `controller as any`. Routes are mounted in `app.ts` under `/api/<domain>`. **Note:** `app.ts` currently mounts only auth, location, master-trek, onboarding, admin, team — vendor/package/booking/payment/review routers exist but aren't mounted yet.
- **Controllers**: read `c.get("userId" | "sessionId" | "role")` (set by `authMiddleware`), call the service, return `ApiResponse.success(msg, data, status).send(c)`. Catch `CustomError` → `logger.warn` + `ApiResponse.error(err.message, err.statusCode)`; anything else → `logger.error` + 500.
- **Services**: business rules; signal failures by `throw new CustomError(message, httpStatus)`.
- **Repositories**: only place that touches `prisma`; typically define reusable `select` objects.
- **Response envelope**: `{ statusCode, success, message, data? }` (`utils/api-response.ts`).
- **Auth**: JWT via `jose` (`lib/jwt.service.ts`, cookie helpers in `helper/jwt.helper.ts`), Google sign-in (`lib/google.service.ts`), argon2 passwords, sessions stored in DB. Roles: `USER`, `VENDOR`, `ADMIN`.
- **Vendor capability**: `utils/vendor-capability.ts` maps each `VendorType` to a max trek `Difficulty` — used to gate what vendors may offer.
- **Integrations**: Resend email (`lib/email.service.ts`), Razorpay payments (`lib/razorpay.service.ts` — note `razorpay` is imported but not yet listed in `apps/api/package.json`).
- **Docs**: OpenAPI JSON at `/openapi.json`, Swagger UI at `/swagger`.

## Conventions / gotchas

- API is ESM with `module: NodeNext` and `verbatimModuleSyntax`: relative imports need the `.js` extension, and type-only imports must use `import type`.
- Env validated with Zod in `src/config/index.ts` (`ALG`, `JWT_ACCESS_SECRET`/`JWT_REFRESH_SECRET` ≥32 chars, token expiries like `15m`/`7d`, `GOOGLE_CLIENT_ID`, `NODE_ENV`); process exits on invalid env. Other vars read directly from `process.env`: `DATABASE_URL` (database pkg), `RESEND_API_KEY`, `EMAIL_FROM`, `FRONTEND_URL`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `LOG_LEVEL`.
- Logging: pino `logger` from `utils/logger.ts` with structured context object first, message second.
- `apps/api` uses TypeScript 7 while the rest of the repo pins 5.9.2; `apps/api` has no `lint`/`check-types` script, so turbo lint/check-types skip it — verify with `pnpm --filter api build`.
