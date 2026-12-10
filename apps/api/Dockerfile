# syntax=docker/dockerfile:1.7
FROM node:24-bookworm-slim AS base
WORKDIR /srv
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates openssl \
    && rm -rf /var/lib/apt/lists/*

FROM base AS tools
RUN npm install --global pnpm@9.0.0

FROM tools AS manifests
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
COPY packages/database/package.json packages/database/
COPY packages/typescript-config/package.json packages/typescript-config/

FROM manifests AS dependencies
RUN --mount=type=cache,id=scout-pnpm,target=/pnpm/store,sharing=locked \
    pnpm --filter api... install --frozen-lockfile --store-dir=/pnpm/store

FROM dependencies AS database
COPY packages/typescript-config/*.json packages/typescript-config/
COPY packages/database/prisma/schema.prisma packages/database/prisma/
COPY packages/database/prisma.config.ts packages/database/tsconfig.json packages/database/
COPY packages/database/src/index.ts packages/database/src/
RUN pnpm --filter @mono/database db:generate && pnpm --filter @mono/database build \
    && cp packages/database/src/generated/prisma/*.so.node packages/database/dist/src/generated/prisma/

FROM database AS build
COPY apps/api/tsconfig.json apps/api/
COPY apps/api/src apps/api/src
RUN pnpm --filter api build

FROM manifests AS production-dependencies
RUN --mount=type=cache,id=scout-pnpm,target=/pnpm/store,sharing=locked \
    pnpm --filter api... install --prod --frozen-lockfile --store-dir=/pnpm/store

FROM base AS runtime
ENV NODE_ENV=production
COPY --from=production-dependencies /srv/node_modules ./node_modules
COPY --from=production-dependencies /srv/apps/api/node_modules ./apps/api/node_modules
COPY --from=production-dependencies /srv/packages/database/node_modules ./packages/database/node_modules
COPY --from=manifests /srv/apps/api/package.json ./apps/api/
COPY --from=manifests /srv/packages/database/package.json ./packages/database/
COPY --from=database /srv/packages/database/dist ./packages/database/dist
COPY --from=build /srv/apps/api/dist ./apps/api/dist
USER node
WORKDIR /srv/apps/api
EXPOSE 4000
HEALTHCHECK --interval=15s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:4000/').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"
CMD ["node", "dist/index.js"]
