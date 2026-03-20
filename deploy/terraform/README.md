# Global external Application Load Balancer (Terraform)

Defines a **global external Application Load Balancer** (`EXTERNAL_MANAGED`) in front of **Cloud Run**.

## Traffic flow

1. **Clients → HTTPS (:443)** — TLS terminates on the **load balancer** (Google-managed certificate).
2. **LB → Cloud Run** — The serverless NEG talks to Cloud Run over **HTTP** on port 8080 (normal for this pattern).
3. **Default route** — **All** requests go to the **frontend** (`clawbank-frontend`) unless you set a separate **`api_hostname`**, in which case that host is routed to the Nest service.

Set **`app_hostname`** (e.g. `app.example.com`) and leave **`api_hostname`** empty for **frontend-only** HTTPS through the LB. The Nest API can still be used via its direct `*.run.app` URL and `NEXT_PUBLIC_CONTROL_PLANE_API`.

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

- Set **`app_hostname`** for your public site. DNS **A/AAAA** → **`load_balancer_ip`**. The managed cert stays in `PROVISIONING` until DNS is correct.
- **HTTP → HTTPS**: port **80** redirects to **443** when TLS is enabled.
- **`api_hostname`** (optional): second hostname for Nest. If **omitted**, no backend NEG is created; the LB only serves the **frontend** container.

If both hostnames are **empty**, Terraform creates an **HTTP-only** LB on **:80** (smoke tests). The URL map still defaults to the **frontend** backend service.

## NestJS vs Next `/api`

The Nest service uses global prefix `api`. The Next app also serves `/api/*`. If you expose Nest on **`api_hostname`**, set **`NEXT_PUBLIC_CONTROL_PLANE_API`** to `https://<api_hostname>`. If Nest is only on **`*.run.app`**, point that env at the Cloud Run URL instead.

## CI/CD

GitHub Actions runs `terraform apply` when **`TF_STATE_BUCKET`** (variable or secret) is set. Optional: **`LB_APP_HOSTNAME`** (`TF_VAR_app_hostname`), **`LB_API_HOSTNAME`** (`TF_VAR_api_hostname`).

See **`docs/DEPLOY_CLOUD_RUN.md`** and **`docs/GITHUB_SECRETS.md`**.
