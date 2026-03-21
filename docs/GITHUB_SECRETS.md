# GitHub Actions secrets & variables (`densub/claw-bank-poc`)

## Quick sync from `.env`

Requires [GitHub CLI](https://cli.github.com/) (`gh auth login`).

```bash
cd claw-bank-poc
chmod +x scripts/gh-sync-secrets-from-env.sh
GITHUB_REPO=densub/claw-bank-poc ./scripts/gh-sync-secrets-from-env.sh
```

This script:

- Sets **secrets** from your `.env` for `NEXT_PUBLIC_SUPABASE_*`, `NEXT_PUBLIC_CONTROL_PLANE_API`, **`SUPABASE_SERVICE_ROLE_KEY`**, **`PROD_DATABASE_URL` / `PROD_DIRECT_URL`** (Cloud Run frontend + backend DB), optional `DATABASE_URL` / `DIRECT_URL`, and optional `CRON_SECRET` / `OPENAI_API_KEY` / `CORS_ORIGINS` when present.
- Sets **repository variables** `TF_STATE_BUCKET=tf_state_clawbank` and `TF_STATE_PREFIX=clawbank-alb`.
- Does **not** set `GOOGLE_CREDENTIALS` (use a service-account JSON file).

### GCP key (manual)

```bash
gh secret set GOOGLE_CREDENTIALS --repo densub/claw-bank-poc < path/to/deployer-sa-key.json
```

## Reference

| Name | Type | Used by |
|------|------|--------|
| `GOOGLE_CREDENTIALS` | Secret | `auth@v2` — full SA JSON |
| `NEXT_PUBLIC_SUPABASE_URL` | Secret | Frontend Docker build |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Secret | Frontend Docker build |
| `NEXT_PUBLIC_CONTROL_PLANE_API` | Secret | Frontend Docker build — Nest base URL with `/api` (e.g. `https://api.clawbank.to/api`) |
| `SUPABASE_SERVICE_ROLE_KEY` | **Secret (required for backend deploy)** | Nest verifies Bearer tokens — **never** use in Next client code |
| `PROD_DATABASE_URL` | **Secret (required for deploy)** | Supabase **pooler** URL — injected into **Cloud Run** frontend + **backend** |
| `PROD_DIRECT_URL` | **Secret (required for deploy)** | Supabase **direct** Postgres URL — injected into **Cloud Run** frontend + **backend** |
| `DATABASE_URL` / `DIRECT_URL` | Secret (optional) | Synced by `gh-sync-secrets-from-env.sh` for local/CLI parity; deploy uses **`PROD_*`** above |
| `TF_STATE_BUCKET` | **Variable** (or secret) | Terraform GCS backend — e.g. `tf_state_clawbank` |
| `TF_STATE_PREFIX` | **Variable** (optional) | Defaults to `clawbank-alb` |
| `LB_APP_HOSTNAME` | Secret (optional) | Terraform — app hostname for ALB + cert |
| `LB_API_HOSTNAME` | Secret (optional) | Terraform — API hostname for ALB + cert |

The app **does not** bake a public base URL into the client. Cloud Run and load balancers send `Host` and `X-Forwarded-*`; the server builds redirect URLs from those headers.

## Security

- Never commit `.env` or SA JSON keys.
- If `.env` or keys were shared, rotate Supabase and database passwords in the Supabase/GCP consoles.
