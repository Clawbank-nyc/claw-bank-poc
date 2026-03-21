# Deploy to Google Cloud Run (ClawBank)

This repo ships **two** container images and **two** Cloud Run services:

| Service | Cloud Run name | Image |
|--------|----------------|--------|
| Next.js app (UI + App Router API routes) | `clawbank-frontend` | `frontend` |
| NestJS control-plane API (`backend/`) | `clawbank-backend` | `backend` |

**GCP project**

- **Project ID:** `clawbank`
- **Project number:** `604425268562`
- **Region (production):** `us-east1` (US East; adjust in the workflow if you prefer `us-east4` / `us-east5`)

**Supabase** stays external: auth + Postgres URLs and keys are configured via env vars on Cloud Run (and GitHub Secrets for `NEXT_PUBLIC_*` at **image build** time).

---

## 1. Enable APIs

**Do this once** (as a project Owner, or with a user that can enable APIs). If Artifact Registry is not enabled, CI fails with `SERVICE_DISABLED` / `PERMISSION_DENIED` when pushing images.

Console: [enable Artifact Registry API](https://console.developers.google.com/apis/api/artifactregistry.googleapis.com/overview?project=clawbank) (same for Cloud Run if needed).

Or CLI:

```bash
gcloud config set project clawbank

gcloud services enable \
  run.googleapis.com \
  artifactregistry.googleapis.com \
  iamcredentials.googleapis.com \
  compute.googleapis.com \
  --project=clawbank
```

The deploy workflow also runs `gcloud services enable` for those APIs. That only succeeds if the **GitHub deployer service account** has **`roles/serviceusage.serviceUsageAdmin`** (or Owner/Editor) on the project. If you prefer minimal IAM, enable APIs manually (above) and **do not** grant Service Usage Admin; the workflow step may log a permission error—then rely on APIs already being on.

---

## 2. Artifact Registry (Docker)

The GitHub Action creates the repository `clawbank-containers` in `us-east1` if it does not exist. To create it manually:

```bash
gcloud artifacts repositories create clawbank-containers \
  --repository-format=docker \
  --location=us-east1 \
  --project=clawbank \
  --description="ClawBank container images"
```

Images:

- `us-east1-docker.pkg.dev/clawbank/clawbank-containers/frontend:<tag>`
- `us-east1-docker.pkg.dev/clawbank/clawbank-containers/backend:<tag>`

---

## 3. Service account for GitHub Actions (JSON key — default workflow)

The deploy workflow uses **`google-github-actions/auth`** with **`credentials_json`** and the repo secret **`GOOGLE_CREDENTIALS`**.

1. Create a deployer service account, e.g. `github-actions-deployer@clawbank.iam.gserviceaccount.com`.

2. Grant it (minimum for this flow):

   - `roles/run.admin` — deploy Cloud Run services  
   - `roles/iam.serviceAccountUser` — act as the Cloud Run runtime service account when deploying  
   - `roles/artifactregistry.writer` — push images  
   - `roles/serviceusage.serviceUsageConsumer` — use enabled APIs  
   - *(Optional)* `roles/serviceusage.serviceUsageAdmin` — lets CI run `gcloud services enable` (see §1). Skip if you enable APIs manually once.  
   - *(If using Terraform for the load balancer)* `roles/compute.admin` (or narrower LB/NEG roles) on the project, plus **`storage.objectAdmin`** (or `roles/storage.admin`) on the **Terraform state GCS bucket**.

3. **IAM → Service accounts →** your deployer SA → **Keys → Add key → JSON**. Download the file **once**, never commit it.

4. In GitHub → **Repository → Settings → Secrets and variables → Actions**, add:

   | Secret | Value |
   |--------|--------|
   | `GOOGLE_CREDENTIALS` | Paste the **entire** JSON key (single secret; must be valid JSON). |
   | `NEXT_PUBLIC_SUPABASE_URL` | From Supabase dashboard |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | From Supabase dashboard |
   | `PROD_DATABASE_URL` | Supabase **pooler** connection string (same as in `.env` when `DATABASE_ENV=production`) |
   | `PROD_DIRECT_URL` | Supabase **direct** Postgres URL (for Prisma `directUrl`) |

No `NEXT_PUBLIC_APP_URL`: redirects use **request headers** on the server and **`window.location.origin`** in the browser.

**Alternative (no JSON key):** Use [Workload Identity Federation with GitHub](https://cloud.google.com/iam/docs/workload-identity-federation-with-deployment-pipelines#github) and change the workflow auth step to `workload_identity_provider` + `service_account` instead of `credentials_json`.

---

## 4. Cloud Run environment variables (runtime)

The **Deploy Cloud Run** workflow sets the frontend **database** env from GitHub secrets **`PROD_DATABASE_URL`** and **`PROD_DIRECT_URL`** on each deploy (`DATABASE_ENV=production`, plus `DATABASE_URL` / `DIRECT_URL` mirrored for Prisma). If those secrets are missing, the deploy step fails with a clear error.

### Prisma `db push` in CI

Before Docker builds, the workflow may run **`npx prisma db push`** against production Postgres when:

- **`prisma/**` changed** in the pushed commit on `main`, or  
- You run **Actions → Deploy Cloud Run → Run workflow** and enable **Run Prisma db push**.

Environment for that step matches Prisma’s datasource: **`DATABASE_URL`** = secret `PROD_DATABASE_URL`, **`DIRECT_URL`** = secret **`PROD_DIRECT_URL`** (direct connection for schema DDL). The GitHub deployer does not need GCP DB access—only valid Supabase URLs in secrets.

Destructive schema changes may fail until you run an interactive `db push` locally with `--accept-data-loss` or switch to migrations; that is intentional for production safety.

You can still add or override vars in the console or `gcloud run services update` (e.g. `CRON_SECRET`, `AUTH_MAX_SESSION_SECONDS`).

### Frontend (`clawbank-frontend`)

**From CI (required secrets):**

- `PROD_DATABASE_URL` / `PROD_DIRECT_URL` — Supabase pooler + direct (same strings as `.env` / `.env.example`).

**Baked at Docker build (not runtime):**

- `NEXT_PUBLIC_SUPABASE_*` — client bundle.

**Optional (set manually on the service if needed):**

- `CRON_SECRET`, `AUTH_MAX_SESSION_SECONDS`, etc.

### Backend (`clawbank-backend`)

- `PORT` is set by Cloud Run (8080).
- Set `CORS_ORIGINS` to your **frontend** origin, e.g. `https://clawbank-frontend-xxxxx.run.app` or your **`app`** hostname behind the load balancer (comma-separated if multiple).
- Set **`NEXT_PUBLIC_CONTROL_PLANE_API`** (build-time) to the public Nest base URL including the global `/api` prefix, e.g. `https://api.clawbank.to/api` for production. Store it as GitHub Actions secret **`NEXT_PUBLIC_CONTROL_PLANE_API`** for CI (see `docs/GITHUB_SECRETS.md`).

---

## 5. Global external Application Load Balancer (Terraform IaC)

Infrastructure lives in **`deploy/terraform/`**. It provisions a **global external Application Load Balancer** (`EXTERNAL_MANAGED`) that **terminates HTTPS** and forwards to **Cloud Run over HTTP** (serverless NEG). Cloud Run services must exist **before** the first `terraform apply`.

| Concept | Notes |
|--------|--------|
| **HTTPS** | **TLS ends at the load balancer** (managed cert on :443; :80 redirects to HTTPS when TLS is enabled). The frontend container does not terminate TLS for LB traffic. |
| **Routing** | **Default / primary**: all LB traffic goes to **`clawbank-frontend`**. Optionally set **`api_hostname`** to add a second host → Nest; if omitted, no Nest resources are attached to the LB (Nest can still use `*.run.app`). |
| **DNS** | Point **`LB_APP_HOSTNAME`** at **`load_balancer_ip`** (A/AAAA). Cert stays `PROVISIONING` until DNS propagates. |
| **State** | Use a **GCS bucket** for remote state (required for CI). Create a bucket once and grant the deployer SA **object read/write** on it. |

**GitHub Actions (optional)** — see also **`docs/GITHUB_SECRETS.md`**

| Name | Type | Purpose |
|------|------|---------|
| `TF_STATE_BUCKET` | **Variable** (or secret) | e.g. `tf_state_clawbank` — if set, runs **Terraform Init + Apply** after Cloud Run deploy. |
| `TF_STATE_PREFIX` | Variable (optional) | Defaults to `clawbank-alb` in the sync script. |
| `LB_APP_HOSTNAME` | Secret | e.g. `app.example.com` — **HTTPS** + route to **frontend** Cloud Run. |
| `LB_API_HOSTNAME` | Secret | Optional. e.g. `api.example.com` — second host → Nest. Leave unset for **frontend-only** LB. |

After apply, read **`load_balancer_ip`** from `terraform output` and create DNS records. Point your app hostname at the LB; set **`NEXT_PUBLIC_CONTROL_PLANE_API`** (build-time) for the Nest base URL when using a separate API host.

Details: **`deploy/terraform/README.md`**.

---

## 6. Local Docker (optional)

### One command: Postgres + frontend + backend

From repo root (uses `docker-compose.yml`):

```bash
cp .env.example .env   # set real NEXT_PUBLIC_SUPABASE_* values
docker compose up --build
```

- **Frontend:** http://localhost:3000  
- **Nest backend:** http://localhost:4100 (e.g. `GET /api/agents`)  
- **Postgres:** `localhost:25432` → container `5432` (default host port avoids common conflicts on `5432`/`5433`). Set `COMPOSE_POSTGRES_PORT` to use another host port.

Apply the Prisma schema once (from your machine, while Compose is running):

```bash
DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:25432/clawbank?schema=public" \
DIRECT_URL="postgresql://postgres:postgres@127.0.0.1:25432/clawbank?schema=public" \
npm run db:push
```

If Docker reports **address already in use**, another process (or a leftover container) owns that port — run `docker compose down`, check `docker ps`, or `lsof -nP -iTCP:25432 -sTCP:LISTEN` (macOS).

**Auth redirects:** server-side redirects use **`Host` / `X-Forwarded-***` from the request (see `lib/auth/public-origin.ts`). Add every origin you use + `/auth/callback` in Supabase → Authentication → URL configuration.

**Schema:** if Prisma errors say tables are missing, run `docker compose --profile setup run --rm db-push` (with Postgres up) or `npm run db:push` from the host against the published port.

> A single `docker run` only starts **one** container. Use **`docker compose up`** to run multiple services together.

### Build images only (no Compose)

From repo root:

```bash
docker build -f deploy/docker/frontend/Dockerfile \
  --build-arg NEXT_PUBLIC_SUPABASE_URL="$NEXT_PUBLIC_SUPABASE_URL" \
  --build-arg NEXT_PUBLIC_SUPABASE_ANON_KEY="$NEXT_PUBLIC_SUPABASE_ANON_KEY" \
  -t clawbank-frontend:local .

docker build -f deploy/docker/backend/Dockerfile -t clawbank-backend:local backend
```

**Frontend image notes**

- The Dockerfile copies `prisma/` before `npm ci` so `postinstall` → `prisma generate` succeeds.
- The **builder** stage sets placeholder `LOCAL_*_URL` values so `next build` can load route modules (`lib/db` validates at import time). **Runtime** on Cloud Run must use your real Supabase Postgres URLs.
- `GET /api/marketplace` is `force-dynamic` so the build does not try to query the DB during static generation.

**Smoke test (after build)**

```bash
docker run -d --name be -p 4100:8080 clawbank-backend:local
docker run -d --name fe -p 3100:8080 \
  -e DATABASE_ENV=local \
  -e 'LOCAL_DATABASE_URL=postgresql://user:pass@host:5432/db?schema=public' \
  -e 'LOCAL_DIRECT_URL=postgresql://user:pass@host:5432/db?schema=public' \
  clawbank-frontend:local
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:4100/api/agents   # expect 200
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:3100/               # expect 200
docker rm -f fe be
```

---

## 7. GitHub Actions

Workflow: `.github/workflows/deploy-cloud-run.yml`

- Triggers on **push to `main`** and **workflow_dispatch**.
- Authenticates with **`GOOGLE_CREDENTIALS`** (service account JSON).
- Enables **Compute** API alongside Artifact Registry / Run (for Terraform when used).
- Builds and pushes both images, then deploys `clawbank-frontend` and `clawbank-backend`.
- If **`TF_STATE_BUCKET`** is set, runs **Terraform** in `deploy/terraform/` to create/update the **global external ALB**.

To change region or names, edit the `env:` block at the top of that file.

---

## 8. Supabase auth redirect URLs

In the Supabase dashboard, add your production frontend URL (and `/auth/callback` if you use that path) to **Redirect URLs**.
