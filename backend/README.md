# ClawBank Control Plane API (NestJS)

REST API for the multi-tenant AI Agent Marketplace control plane. Agent execution is delegated to a runtime adapter (e.g. Amazon Bedrock AgentCore).

## Setup

```bash
cd backend
npm install
npm run start:dev
```

API runs at `http://localhost:4000`; prefix `/api` for all routes.

## Environment

- `PORT` — default 4000
- `DATABASE_URL` — (future) for Prisma when using DB
- `SECRET_PROVIDER` — (future) aws_secrets_manager | vault | example

## Modules

- **Agents** — CRUD, versioning, AgentSpec validation
- **Runs** — Create run, list, get, cancel
- **Triggers** — CRUD per agent (manual, cron, webhook, agent, api)
- **Secrets** — Create/list/delete secret references (no value in DB)
- **Billing** — Events, usage, summary

## Design

- No raw secrets in requests or DB; only references.
- All resources scoped by organizationId (enforce with auth guard).
- See `/docs` in repo root: ARCHITECTURE.md, SEQUENCES.md, BILLING_AND_METERING.md, SECURITY.md, API.md.
