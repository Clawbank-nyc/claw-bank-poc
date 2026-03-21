# Next.js standalone — context: repository root (.)
# Cloud Run sets PORT (default 8080).
# Copy `prisma/` before `npm ci` so `postinstall` → `prisma generate` can run.

FROM node:20-bookworm-slim AS deps
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci

FROM node:20-bookworm-slim AS builder
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Next.js expects `public/` for static assets; repo may omit it — ensure it exists for `COPY` in runner.
RUN mkdir -p public

# Baked into client bundle at build time (no NEXT_PUBLIC_APP_URL — origin from request / browser)
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY
ARG NEXT_PUBLIC_CONTROL_PLANE_API
ENV NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL
ENV NEXT_PUBLIC_SUPABASE_ANON_KEY=$NEXT_PUBLIC_SUPABASE_ANON_KEY
ENV NEXT_PUBLIC_CONTROL_PLANE_API=$NEXT_PUBLIC_CONTROL_PLANE_API

# `next build` loads API route modules → `lib/db` validates URL. No DB connection occurs.
ENV DATABASE_ENV=local
ENV LOCAL_DATABASE_URL=postgresql://docker_build:docker_build@127.0.0.1:5432/docker_build?schema=public
ENV LOCAL_DIRECT_URL=postgresql://docker_build:docker_build@127.0.0.1:5432/docker_build?schema=public

ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM node:20-bookworm-slim AS runner
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

RUN groupadd --system --gid 1001 nodejs && useradd --system --uid 1001 --gid nodejs nextjs

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs

EXPOSE 8080
ENV PORT=8080
ENV HOSTNAME=0.0.0.0

CMD ["node", "server.js"]
