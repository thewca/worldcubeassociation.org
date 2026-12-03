# syntax=docker.io/docker/dockerfile:1

FROM node:26-alpine AS base

RUN npm install -g corepack
RUN corepack enable

# Vault is its own stage so that its version sits in a `FROM` line, the only line of a Dockerfile that Dependabot reads.
FROM hashicorp/vault:1.21.4 AS vault

FROM base AS deps

# Check https://github.com/nodejs/docker-node/tree/b4117f9333da4138b03a546ec926ef50a31506c3#nodealpine to understand why libc6-compat might be needed.
RUN apk add --no-cache libc6-compat

# NewRelic v12 does not bundle Alpine-compatible binaries anymore. So they have to be built from scratch.
#   See https://github.com/newrelic/node-native-metrics?tab=readme-ov-file#musl-libc-systems for details.
RUN apk add g++ make py3-pip

WORKDIR /app

COPY package.json yarn.lock* .yarnrc.yml ./
COPY .yarn/patches ./.yarn/patches
COPY src/theme.ts ./src/theme.ts
RUN yarn install --immutable

# Documentdb cert
RUN wget https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem -O ./global-bundle.pem

FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

ARG WCA_SITE
ARG NEXT_ASSET_PREFIX

# Next.js collects completely anonymous telemetry data about general usage.
# Learn more here: https://nextjs.org/telemetry
# Uncomment the following line in case you want to disable telemetry during the build.
ENV NEXT_TELEMETRY_DISABLED=1

# ENV Needed to be compiled into the static build
ENV NEXT_PUBLIC_WCA_FRONTEND_API_URL="https://$WCA_SITE/api/"
ENV NEXT_PUBLIC_WEBSOCKET_URL="https://$WCA_SITE/api/v1/live/cable"
ENV PROPRIETARY_FONT="TTNormsPro"
# Next is served from its own subdomain, so the colour mode cookie has to be set
# on the parent domain for the Rails sign in pages to see it.
# TODO: Drop this when we launch
ENV NEXT_PUBLIC_THEME_COOKIE_DOMAIN=".worldcubeassociation.org"
# Baked into the client bundle at build time, so it cannot be set per task definition
ENV NEXT_ASSET_PREFIX=$NEXT_ASSET_PREFIX
# Create the types and build
RUN LOCALE_DIR="./src/lib/i18n/locales" yarn run build:translations
RUN yarn types:openapi
 # Pages are prerendered against the throwaway MongoDB started by .github/actions/build-js-image,
#   so these credentials only ever exist inside the CI runner.
RUN NODE_ENV=production \
    DATABASE_URI="mongodb://localhost:27017/payload" \
    DATABASE_USER=root \
    DATABASE_PASSWORD=root \
    PAYLOAD_SECRET=build-only \
    AUTH_SECRET=build-only \
    MEDIA_BUCKET_CDN="https://assets-nextjs.worldcubeassociation.org" \
    yarn run build

# Export-only stage. Building with `--target assets --output type=local` writes the
# client bundle to the local filesystem for the S3 sync. It shares the `builder` stage
# with the runner image, so the digests S3 serves and the digests the app links to
# cannot drift apart.
FROM scratch AS assets
COPY --from=builder /app/.next/static /_next/static

# Production image, copy all the files and run next
FROM base AS runner
WORKDIR /app

ENV NODE_ENV=production
# Uncomment the following line in case you want to disable telemetry during runtime.
ENV NEXT_TELEMETRY_DISABLED=1
# As per https://authjs.dev/getting-started/deployment#docker
ENV AUTH_TRUST_HOST=true
RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public

# Automatically leverage output traces to reduce image size
# https://nextjs.org/docs/advanced-features/output-file-tracing
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=deps /app/global-bundle.pem /app/global-bundle.pem
COPY --from=vault /bin/vault /usr/local/bin/vault
COPY --from=builder /app/docker-entrypoint.sh /app/docker-entrypoint.sh
COPY --from=builder /app/purge-stale-cache.mjs /app/purge-stale-cache.mjs

# jq = Reading JSON data transmitted from Vault to extract secrets
RUN apk add --no-cache jq

USER nextjs

EXPOSE 3000

ENV PORT=3000
ENV KEEP_ALIVE_TIMEOUT=65000
ENV NEW_RELIC_LOG='stdout'

# server.js is created by next build from the standalone output
# https://nextjs.org/docs/pages/api-reference/config/next-config-js/output
ENV HOSTNAME="0.0.0.0"
ENV NODE_OPTIONS='-r newrelic'
ENTRYPOINT ["/app/docker-entrypoint.sh"]
