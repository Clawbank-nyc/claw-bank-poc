# Billing and Metering Design

## Principles

- **Charge when runs happen** — No charge for creating or storing an agent. Billing events are created per run (and optionally per tool call / email / storage).
- **BYO model key** — If the user supplies their own model API key, we do not bill for model tokens; we may still bill a platform fee per run.
- **Granular meters** — Separate usage dimensions for platform fee, runtime usage, browser/code sessions, storage, email, external tool calls.

## Data Model

### BillingEvent

Record for each chargeable event (one per run at minimum; optionally per sub-action).

| Field | Type | Description |
|-------|------|-------------|
| id | string | PK |
| organizationId | string | Tenant |
| agentRunId | string | FK to AgentRun (nullable for non-run charges) |
| eventType | enum | run_platform_fee, runtime_usage, browser_session, code_session, storage, email_delivery, tool_call, etc. |
| quantity | decimal | e.g. 1 for run, N for tokens/emails |
| unit | string | run, token, email, gb_second, etc. |
| unitPriceCents | int | Price per unit in cents |
| totalCents | int | quantity * unitPriceCents (or tiered) |
| currency | string | USD |
| metadata | json | runId, modelId, toolId, etc. |
| createdAt | timestamp | |

### UsageMeter

Aggregated view for display and enforcement (e.g. per-org daily/monthly totals).

| Field | Type | Description |
|-------|------|-------------|
| id | string | PK |
| organizationId | string | |
| periodStart | date | e.g. 2025-03-01 |
| periodEnd | date | e.g. 2025-03-31 |
| dimension | string | runs, tokens, emails, storage_gb_seconds |
| quantity | decimal | Sum for period |
| createdAt / updatedAt | timestamp | |

## Metering Dimensions

| Dimension | When Recorded | Unit | Notes |
|-----------|----------------|------|-------|
| platform_fee | On run start or complete | per run | Fixed fee per run (e.g. $0.01) |
| runtime_usage | On run complete | tokens or seconds | From runtime response; 0 if BYO key |
| browser_session | If browser tool used | per run or per minute | Optional tier |
| code_session | If code execution used | per run or per minute | Optional tier |
| storage | Periodic or on write | gb_second | Vector store / memory |
| email_delivery | On send | per email | |
| tool_call | On external tool invoke | per call | Per tool type or flat |

## Limits and Enforcement

- **Max spend per run** — From AgentSpec `budget.maxSpendPerRunCents`. Before invoking runtime, check; after run, sum BillingEvents for that run and fail if over (or stop before sending next tool call).
- **Max spend per day/month** — Stored per organization. Before enqueueing a new run, compare UsageMeter for current period + estimated cost vs limit; reject if over.
- **BYO model** — If `modelApiKeyRef` is set, do not create `runtime_usage` BillingEvent for model tokens; still create `platform_fee` and tool/email events.

## Recording Flow

1. **Run start** — Create BillingEvent: eventType=run_platform_fee, quantity=1, totalCents=platformFeeCents.
2. **Run complete** — From runtime response: input/output tokens (if not BYO). Create runtime_usage events. Add tool_call events per tool invocation. Add email_delivery per email sent.
3. **Aggregation** — Background job or on-write: update UsageMeter for organization + period + dimension.

## API

- `GET /organizations/:orgId/billing/events` — List BillingEvents (paginated, filter by runId, date).
- `GET /organizations/:orgId/billing/usage` — Get UsageMeter for period(s).
- `GET /organizations/:orgId/billing/summary` — Current period totals and limits.
