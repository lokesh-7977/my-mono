# syntax=docker/dockerfile:1.7
FROM node:24-bookworm-slim AS dependencies
WORKDIR /srv
RUN npm install --global pnpm@9.0.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json apps/web/
COPY packages/ui/package.json packages/ui/
COPY packages/tailwind-config/package.json packages/tailwind-config/
COPY packages/typescript-config/package.json packages/typescript-config/
RUN --mount=type=cache,id=scout-pnpm,target=/pnpm/store,sharing=locked \
    pnpm --filter web... install --frozen-lockfile --store-dir=/pnpm/store

FROM dependencies AS build
COPY apps/web apps/web
COPY packages/ui packages/ui
COPY packages/typescript-config packages/typescript-config
COPY packages/tailwind-config packages/tailwind-config
ARG NEXT_PUBLIC_API_URL=/api
ARG NEXT_PUBLIC_GOOGLE_CLIENT_ID
ARG NEXT_PUBLIC_GOOGLE_MAP
ARG NEXT_PUBLIC_WHATSAPP_NUMBER
ENV NEXT_TELEMETRY_DISABLED=1
RUN pnpm --filter web build

FROM node:24-bookworm-slim AS runtime
WORKDIR /srv
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3002
COPY --from=build --chown=node:node /srv/apps/web/.next/standalone ./
COPY --from=build --chown=node:node /srv/apps/web/.next/static ./apps/web/.next/static
COPY --from=build --chown=node:node /srv/apps/web/public ./apps/web/public
USER node
EXPOSE 3002
CMD ["node", "apps/web/server.js"]
