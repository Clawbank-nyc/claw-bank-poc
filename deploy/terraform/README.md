# Global external Application Load Balancer (Terraform)

Defines a **global external Application Load Balancer** (`EXTERNAL_MANAGED`) with **serverless NEGs** to the two Cloud Run services (`clawbank-frontend`, `clawbank-backend`).

## Prerequisites

- Cloud Run services must **already exist** (deploy images first).
- Enable **Compute API** (`compute.googleapis.com`) — the GitHub workflow enables it.
- Deployer / operator IAM must be able to create load balancers, NEGs, forwarding rules, and SSL certs (e.g. `roles/compute.admin` on the project, plus **Storage** access to the Terraform state bucket).

## State backend

The root module uses a **partial `gcs` backend**. Initialize with:

```bash
cd deploy/terraform
terraform init \
  -backend-config="bucket=YOUR_BUCKET" \
  -backend-config="prefix=clawbank-alb"
```

For local plans without a remote bucket:

```bash
terraform init -backend=false
```

## Hostnames & TLS

- Set **`app_hostname`** / **`api_hostname`** (e.g. `app.example.com`, `api.example.com`) for **host-based routing** and a **Google-managed certificate**.
- Point **DNS A/AAAA** records for both names at the **`load_balancer_ip` output**. Certificates stay in `PROVISIONING` until DNS is correct.
- **HTTP → HTTPS** redirect is enabled when TLS is used (port 80 redirects to 443).

If both hostnames are **empty**, Terraform still creates the LB with **HTTP on :80** only (useful for smoke tests). The default URL map sends unmatched traffic to the **frontend** backend.

## NestJS vs Next `/api`

The Nest service uses global prefix `api` (routes like `/api/...`). The Next app also serves `/api/*`. Use **`api_hostname`** for the Nest control plane and set **`NEXT_PUBLIC_CONTROL_PLANE_API`** to `https://<api_hostname>` so the browser talks to the API host, not the app host.

## CI/CD

GitHub Actions runs `terraform apply` **only when** the repository secret **`TF_STATE_BUCKET`** is set (GCS bucket for state). Optional: **`TF_STATE_PREFIX`** (defaults to `clawbank-alb`). Optional: **`LB_APP_HOSTNAME`**, **`LB_API_HOSTNAME`**.

See **`docs/DEPLOY_CLOUD_RUN.md`**.
