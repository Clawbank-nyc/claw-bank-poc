# Supabase + Prisma (this repo)

This project already has Prisma configured. You **do not** need to run `npx prisma init` (it would conflict with the existing `prisma/schema.prisma`).

## 1) Dependencies (already done)

- `prisma` is in `devDependencies`
- `@prisma/client` is in `dependencies`
- After clone: `npm install` (runs `prisma generate` via `postinstall`)

## 2) Environment variables

Supabase Dashboard → **Connect** → **ORM** → **Prisma** shows two URLs.

Copy them into **`.env`** at the repo root (same values can also live in `.env.local` for Next.js, but see below).

Recommended (add `sslmode=require`):

```env
# Pooled — runtime / app queries (port 6543, PgBouncer)
DATABASE_URL="postgresql://postgres.YOUR_PROJECT_REF:[YOUR-PASSWORD]@aws-1-us-east-2.pooler.supabase.com:6543/postgres?pgbouncer=true&sslmode=require"

# Direct — migrations / prisma db push (Supabase shows pooler :5432 or db host; use exact strings from the dashboard)
DIRECT_URL="postgresql://postgres.YOUR_PROJECT_REF:[YOUR-PASSWORD]@aws-1-us-east-2.pooler.supabase.com:5432/postgres?sslmode=require"
```

**Important:** `npx prisma db push` and `prisma migrate` read **`.env` by default**, not `.env.local`. Either:

- put `DATABASE_URL` + `DIRECT_URL` in `.env`, or  
- run: `export $(grep -v '^#' .env.local | xargs) && npx prisma db push` (or use a small wrapper script).

Next.js still loads `.env.local` for `next dev` / `next build`.

## 3) Prisma schema

`prisma/schema.prisma` uses:

```prisma
datasource db {
  provider  = "postgresql"
  url       = env("DATABASE_URL")
  directUrl = env("DIRECT_URL")
}
```

## 4) Apply schema to Supabase

```bash
npm run db:push
```

Optional seed:

```bash
npm run db:seed
```

## 5) Optional: Supabase agent skills

If you use Codex/Cursor agent skills:

```bash
npx skills add supabase/agent-skills
```

This is optional and not required for the app to run.
