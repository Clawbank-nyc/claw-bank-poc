# ClawBank API (NestJS)

REST API backed by the same Postgres database as the Next.js app (Prisma). **Agents**, **saved workflows**, **marketplace listing (read)**, and **Vertex AI runs** live here.

Global prefix: **`/api`** (e.g. `GET /api/agents`, `POST /api/agents/:id/run`).

## Local dev

Nest loads **both** `backend/.env` and the repo root **`../.env`** (root wins on duplicate keys).

When **`DATABASE_ENV=local`**, Supabase JWT checks are **skipped** (dev only): requests are treated as the first `User` in the DB, or a row is created as `local-dev@clawbank.internal`, unless **`LOCAL_DEV_USER_ID`** is set. Set the same `DATABASE_ENV=local` on **Next** so middleware does not force login.

If `DATABASE_ENV` is not `local` and `GET /api/agents` returns **401**, set **`SUPABASE_SERVICE_ROLE_KEY`** and Supabase URL on the backend (same project as `NEXT_PUBLIC_SUPABASE_*` in Next).

From repo root (after `npm run db:push` and valid DB env — same as Next):

```bash
cd backend
npm install
npx prisma generate --schema=../prisma/schema.prisma   # once per install (Docker runs this in the image)
export DATABASE_ENV=local
export LOCAL_DATABASE_URL="postgresql://postgres:postgres@localhost:5432/clawbank?schema=public"
# Optional when not using local auth bypass: Supabase + Vertex
# export SUPABASE_URL="$NEXT_PUBLIC_SUPABASE_URL"
# export SUPABASE_SERVICE_ROLE_KEY="your-service-role-secret"
export GOOGLE_CLOUD_PROJECT="your-gcp-project"
export VERTEX_LOCATION="us-central1"
npm run start:dev
```

Default listen: **`http://localhost:4000`**. Set `NEXT_PUBLIC_CONTROL_PLANE_API=http://localhost:4000/api` in the Next `.env` so the browser calls this API.

## Environment

| Variable | Purpose |
|----------|---------|
| `DATABASE_ENV` | `local` or `production` (same semantics as `lib/db.ts` in Next). **`local`** skips Supabase auth in Nest (dev only). |
| `LOCAL_DEV_USER_ID` | Optional; when `DATABASE_ENV=local`, use this Prisma `User.id` instead of first user / auto-create |
| `LOCAL_DATABASE_URL` / `PROD_DATABASE_URL` | Prisma connection |
| `DATABASE_URL` | Optional mirror for Prisma CLI / tooling |
| `SUPABASE_URL` or `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server only** — validates `Authorization: Bearer <access_token>` from the browser |
| `GOOGLE_CLOUD_PROJECT` | GCP project for Vertex AI (or `GCP_PROJECT`). **Required** for production runs. If unset and `DATABASE_ENV=local`, runs return a **mock** reply (no Gemini call). |
| `VERTEX_LOCATION` | Region (default `us-central1`) |
| `CORS_ORIGINS` | Optional comma-separated allowed origins (default: reflect request in dev) |
| `PORT` | Listen port (Cloud Run sets `8080`) |

On GCP, attach a service account with **Vertex AI User** (`roles/aiplatform.user`) to the Cloud Run service; no JSON key file is required when using the metadata server.

## Routes (summary)

- **`GET /api/marketplace`** — public listing (no auth)
- **`GET/POST /api/agents`** — list / create (auth)
- **`GET/PATCH/DELETE /api/agents/:id`** — detail / update / delete (auth; marketplace viewers use GET via listing rules in service)
- **`POST /api/agents/:id/run`** — run agent on **Vertex AI**; persists `AgentRun` logs (auth, owner)
- **`GET/POST /api/workflows`**, **`GET/PUT/DELETE /api/workflows/:id`** — saved workflows (auth)

Removed from earlier scaffolding: separate Nest billing/triggers/secrets/runs modules (replaced by this Prisma-backed surface).
