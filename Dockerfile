# Worms production image (Next.js standalone output).
FROM node:22-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM node:22-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:22-slim AS run
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0 \
    WORMS_DATA_DIR=/data/app WORMS_STORAGE_DIR=/data/storage
RUN mkdir -p /data/app /data/storage && chown -R node:node /data
# Standalone server, then everything the app reads from disk at run time.
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
COPY --from=build --chown=node:node /app/drizzle ./drizzle
COPY --from=build --chown=node:node /app/demo/cache ./demo/cache
COPY --from=build --chown=node:node /app/demo/files ./demo/files
COPY --from=build --chown=node:node /app/demo/inbox ./demo/inbox
COPY --from=build --chown=node:node /app/demo/emails ./demo/emails
COPY --from=build --chown=node:node /app/materials ./materials
COPY --from=build --chown=node:node /app/config ./config
COPY --from=build --chown=node:node /app/prompts ./prompts
COPY --from=build --chown=node:node /app/src/styles/tokens.css ./src/styles/tokens.css
USER node
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=5s --start-period=40s --retries=12 CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server.js"]
