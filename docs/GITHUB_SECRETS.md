# GitHub Actions secrets & variables (`densub/claw-bank-poc`)

## Quick sync from `.env`

Requires [GitHub CLI](https://cli.github.com/) (`gh auth login`).

```bash
cd claw-bank-poc
chmod +x scripts/gh-sync-secrets-from-env.sh
GITHUB_REPO=densub/claw-bank-poc ./scripts/gh-sync-secrets-from-env.sh
```

This script:

- Sets **secrets** from your `.env` for `NEXT_PUBLIC_*`, DB URLs, and optional `CRON_SECRET` / `OPENAI_API_KEY` / `CORS_ORIGINS` when present.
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
| `NEXT_PUBLIC_APP_URL` | Secret | Frontend Docker build — **use production HTTPS URL** for releases |
| `NEXT_PUBLIC_SUPABASE_URL` | Secret | Frontend Docker build |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Secret | Frontend Docker build |
| `TF_STATE_BUCKET` | **Variable** (or secret) | Terraform GCS backend — e.g. `tf_state_clawbank` |
| `TF_STATE_PREFIX` | **Variable** (optional) | Defaults to `clawbank-alb` |
| `LB_APP_HOSTNAME` | Secret (optional) | Terraform — app hostname for ALB + cert |
| `LB_API_HOSTNAME` | Secret (optional) | Terraform — API hostname for ALB + cert |
| `PROD_DATABASE_URL` / `DIRECT_URL` / … | Secret (optional) | Synced for convenience; **set Cloud Run env** separately for runtime DB |

## Production `NEXT_PUBLIC_APP_URL`

Local `.env` often has `http://localhost:3000`. For CI images that power Cloud Run, set:

```bash
gh secret set NEXT_PUBLIC_APP_URL --repo densub/claw-bank-poc --body 'https://YOUR-FRONTEND-URL'
```

Then re-run the deploy workflow so the client bundle matches your public URL.

## Security

- Never commit `.env` or SA JSON keys.
- If `.env` or keys were shared, rotate Supabase and database passwords in the Supabase/GCP consoles.
