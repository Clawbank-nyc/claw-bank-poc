# AI Agent Marketplace — System Architecture

## Overview

The platform is a **multi-tenant control plane** for an AI Agent Marketplace. Agent **execution** is delegated to a third-party hosted runtime (Amazon Bedrock AgentCore). Our system handles identity, billing, agent definitions, versioning, triggers, secrets, and run history; the runtime handles inference, tool execution, and sessions.

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│                           CONTROL PLANE (Our Platform)                            │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐   │
│  │   Auth   │ │ Billing  │ │  Agent   │ │ Version  │ │ Triggers │ │ Secrets  │   │
│  │  (JWT)   │ │ & Meter  │ │ Builder  │ │  Store   │ │  Engine  │ │  Store   │   │
│  └──────────┘ └──────────┘ └──────────┘ └──────────┘ └──────────┘ └──────────┘   │
│         │           │           │            │            │            │          │
│         └───────────┴───────────┴────────────┴────────────┴────────────┴──────────┘
│                                      │                                              │
│                              ┌───────▼───────┐                                      │
│                              │  Canonical     │                                      │
│                              │  AgentSpec     │  (no raw secrets)                    │
│                              └───────┬───────┘                                      │
│                                      │                                              │
└──────────────────────────────────────┼──────────────────────────────────────────────┘
                                       │
                    ┌──────────────────┼──────────────────┐
                    │  Runtime Adapter  │  (pluggable)     │
                    │  - Resolve secrets server-side      │
                    │  - Map AgentSpec → provider config  │
                    │  - Invoke / stream / stop           │
                    └──────────────────┼──────────────────┘
                                       │
┌──────────────────────────────────────┼──────────────────────────────────────────────┐
│                           EXECUTION PLANE (Bedrock AgentCore)                         │
│                              ┌───────▼───────┐                                       │
│                              │ Hosted        │  Sessions, inference,                 │
│                              │ Runtime       │  gateway tools, observability          │
│                              └───────────────┘                                       │
└─────────────────────────────────────────────────────────────────────────────────────┘
```

## Principles

- **Agents are dormant by default** — Creating an agent stores metadata and versioned AgentSpec only. No runtime is provisioned until deployment/run.
- **Pay per run** — Billing events are created when runs execute, not when agents are created.
- **Secrets never in spec** — AgentSpec holds only `SecretReference` IDs. Raw secrets are resolved in the control plane when building runtime config.
- **Multi-tenant** — All resources are scoped by `Organization` and `User`. Runtime sessions and tool gateways are tenant-isolated.
- **Pluggable runtime** — An adapter interface allows swapping Bedrock AgentCore for another provider (e.g. Azure, GCP, or self-hosted) later.

## Component Map

| Layer | Responsibility |
|-------|----------------|
| **API (NestJS)** | REST API, validation, auth, orchestration |
| **Agent Service** | CRUD agents, versions, validate AgentSpec |
| **Trigger Engine** | Evaluate cron/webhook/agent-to-agent; enqueue run requests |
| **Run Orchestrator** | Create AgentRun, resolve secrets, call adapter, persist result, meter & bill |
| **Secret Provider** | Store/retrieve encrypted secrets; never expose to frontend |
| **Runtime Adapter** | Translate AgentSpec → provider config; invoke; stream logs/status |
| **Billing Service** | Record BillingEvent, UsageMeter; enforce limits |
| **Queue** | Decouple trigger → run (e.g. Bull/BullMQ, SQS, or in-process for starter) |

## Data Flow Summary

1. **Create/Update Agent** — UI submits AgentSpec → validated → stored as AgentVersion. Optional: deploy to runtime (create/update deployment).
2. **Trigger** — Manual, cron, webhook, or agent-to-agent creates an execution request → enqueued.
3. **Run** — Worker picks up request → loads spec + resolves secrets → adapter invokes runtime → stream events → persist result, usage, billing → deliver output (UI/email/webhook).
4. **Result** — AgentRun updated; output delivered; session closed.

## Multi-Tenancy

- **Organization** — Top-level tenant. Billing and quotas are per-organization.
- **User** — Belongs to an organization. Auth is user-scoped; API filters by user's org.
- **Agent** — Owned by user, belongs to org. All runs and triggers are org-scoped.
- **Secrets** — Stored per-organization; referenced by ID in AgentSpec. Resolved only in backend.

## Security Boundaries

- All agent creation/update/list/get are authenticated and org-scoped.
- Secret references in AgentSpec are validated to exist and belong to the org.
- Runtime adapter receives only resolved credentials for the specific run (least privilege).
- Tool gateways (e.g. send email, Slack) use narrow wrappers with auth and audit.
- No raw secrets in logs, traces, or API responses.

## Extensibility

- **Runtime adapter interface** — `RuntimeAdapter` with `deploy`, `invoke`, `streamLogs`, `stop`. Implementations: `BedrockAgentCoreAdapter`, (future) `AzureAgentAdapter`, etc.
- **Secret provider interface** — `SecretProvider` with `set`, `get`, `delete`. Implementations: AWS Secrets Manager, Vault, or encrypted DB.
- **Queue abstraction** — `JobQueue` with `publish`, `subscribe`. Implementations: Bull, SQS, or in-memory for dev.
