#!/usr/bin/env bash
# Push local env values to GitHub Actions secrets/variables using `gh`.
#
# Usage (from repo root, after `gh auth login`):
#   chmod +x scripts/gh-sync-secrets-from-env.sh
#   GITHUB_REPO=densub/claw-bank-poc ./scripts/gh-sync-secrets-from-env.sh
#   GITHUB_REPO=densub/claw-bank-poc ./scripts/gh-sync-secrets-from-env.sh /path/to/.env
#
# Does NOT read GOOGLE_CREDENTIALS from .env (use a JSON key file instead).
#
set -euo pipefail

REPO="${GITHUB_REPO:-densub/claw-bank-poc}"
ENV_FILE="${1:-.env}"

if ! command -v gh &>/dev/null; then
  echo "Install GitHub CLI: https://cli.github.com/"
  exit 1
fi

if [[ ! -f "$ENV_FILE" ]]; then
  echo "Usage: GITHUB_REPO=owner/repo $0 [.env]"
  exit 1
fi

set -a
# shellcheck disable=SC1090
source "$ENV_FILE"
set +a

sync_secret() {
  local var_name="$1"
  local value="${!var_name:-}"
  if [[ -n "${value}" ]]; then
    echo "Setting secret: ${var_name}"
    gh secret set "$var_name" --repo "$REPO" --body "$value"
  else
    echo "Skipping (empty): ${var_name}"
  fi
}

echo "Repository: ${REPO}"
echo "Source file: ${ENV_FILE}"
echo ""

# --- Required by deploy-cloud-run.yml (Docker build args) ---
sync_secret NEXT_PUBLIC_SUPABASE_URL
sync_secret NEXT_PUBLIC_SUPABASE_ANON_KEY
sync_secret NEXT_PUBLIC_CONTROL_PLANE_API
sync_secret SUPABASE_SERVICE_ROLE_KEY

# --- Optional: same DB strings for future Cloud Run env / manual wiring ---
sync_secret PROD_DATABASE_URL
sync_secret PROD_DIRECT_URL
sync_secret DATABASE_URL
sync_secret DIRECT_URL

# --- Optional extras if present in .env ---
[[ -n "${CRON_SECRET:-}" ]] && sync_secret CRON_SECRET || true
[[ -n "${OPENAI_API_KEY:-}" ]] && sync_secret OPENAI_API_KEY || true
[[ -n "${CORS_ORIGINS:-}" ]] && sync_secret CORS_ORIGINS || true

# --- Terraform state (bucket name is not secret → repository variable) ---
gh variable set TF_STATE_BUCKET --repo "$REPO" --body "tf_state_clawbank"
echo "Set variable TF_STATE_BUCKET=tf_state_clawbank"

gh variable set TF_STATE_PREFIX --repo "$REPO" --body "clawbank-alb"
echo "Set variable TF_STATE_PREFIX=clawbank-alb"

echo ""
echo "Next steps:"
echo "  1) Set GCP deploy key (not stored in .env):"
echo "       gh secret set GOOGLE_CREDENTIALS --repo ${REPO} < path/to/sa-key.json"
echo "  2) Cloud Run needs PROD_DATABASE_URL + PROD_DIRECT_URL + SUPABASE_SERVICE_ROLE_KEY (synced above if set in .env)."
echo "  3) Optional ALB hostnames:"
echo "       gh secret set LB_APP_HOSTNAME --repo ${REPO} --body 'app.example.com'"
echo "       gh secret set LB_API_HOSTNAME --repo ${REPO} --body 'api.example.com'"
echo ""
echo "  (App URL is not baked in — Cloud Run / LB send X-Forwarded-* and Host.)"
echo ""
echo "Done."
