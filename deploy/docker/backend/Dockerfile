# NestJS API — build context: repository root (.)
# Global prefix: /api (see backend/src/main.ts). Cloud Run sets PORT (default 8080).

FROM node:20-bookworm-slim AS deps
WORKDIR /app
# Prisma resolves the monorepo root to /app (parent of prisma/); without this it tries a broken npm auto-install.
RUN echo '{"name":"clawbank-docker-root","private":true}' > package.json
RUN apt-get update -qq && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*
COPY prisma ./prisma
COPY backend/package.json backend/package-lock.json ./backend/
WORKDIR /app/backend
RUN npm ci

FROM node:20-bookworm-slim AS builder
WORKDIR /app
RUN echo '{"name":"clawbank-docker-root","private":true}' > package.json
RUN apt-get update -qq && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*
COPY prisma ./prisma
COPY backend ./backend
WORKDIR /app/backend
COPY --from=deps /app/backend/node_modules ./node_modules
# Prisma resolves the monorepo root to /app and looks for node_modules there; without this it runs `npm i prisma -D` at /app and fails.
WORKDIR /app
RUN ln -sfn backend/node_modules node_modules
WORKDIR /app/backend
ENV NEXT_TELEMETRY_DISABLED=1
ENV PRISMA_GENERATE_SKIP_AUTOINSTALL=1
RUN npm run build

FROM node:20-bookworm-slim AS runner
WORKDIR /app
RUN echo '{"name":"clawbank-docker-root","private":true}' > package.json
RUN apt-get update -qq && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production
COPY prisma ./prisma
COPY backend/package.json backend/package-lock.json ./backend/
WORKDIR /app/backend
RUN npm ci --omit=dev && npm cache clean --force
WORKDIR /app
RUN ln -sfn backend/node_modules node_modules
WORKDIR /app/backend
ENV PRISMA_GENERATE_SKIP_AUTOINSTALL=1
RUN npx prisma generate --schema=../prisma/schema.prisma
COPY --from=builder /app/backend/dist ./dist

EXPOSE 8080
ENV PORT=8080

CMD ["node", "dist/main.js"]
