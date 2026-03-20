# Sample End-to-End Flow: Market Analysis Agent

This document walks through a single end-to-end flow for a **market analysis agent** that runs on a schedule, uses web search and a research database, and delivers a report by email.

## 1. Setup (One-time)

- **Organization**: `org_market_research`
- **User**: Member of that org, authenticated via JWT.
- **Secrets** (created via API, values never stored in our DB):
  - `OPENAI_API_KEY` → stored in secret provider; we store only `secretRefId`.
  - `SMTP_CREDENTIALS` → for email delivery.
  - `RESEARCH_DB_READONLY` → connection string for read-only DB access.

## 2. Create Agent

**POST /api/agents**

```json
{
  "organizationId": "org_market_research",
  "name": "Weekly Market Analyst",
  "description": "Produces a weekly market summary using web search and research DB.",
  "spec": {
    "version": "1.0",
    "agentName": "Weekly Market Analyst",
    "description": "Summarizes market trends and sends report by email.",
    "systemInstructions": "You are a market analyst. Use the provided tools to gather data and produce a concise weekly summary. Be factual and cite sources.",
    "model": {
      "provider": "openai",
      "modelName": "gpt-4o",
      "modelApiKeyRef": { "ref": "sec_openai_key" },
      "temperature": 0.3,
      "maxOutputTokens": 4096
    },
    "toolPermissions": [
      { "toolKey": "queryResearchDatabase", "enabled": true, "config": { "schema": "market" } },
      { "toolKey": "fetchWebPage", "enabled": true },
      { "toolKey": "sendReportEmail", "enabled": true, "requiresApproval": true }
    ],
    "triggers": [
      { "type": "cron", "config": { "expression": "0 9 * * 1" }, "enabled": true }
    ],
    "budget": {
      "maxSpendPerRunCents": 500,
      "maxTokensPerRun": 10000,
      "maxEmailsPerDay": 5
    },
    "outputChannels": [
      { "type": "email", "config": { "toRef": "default_recipient" } },
      { "type": "ui" }
    ],
    "memory": { "mode": "short_term", "maxHistoryTurns": 10 }
  }
}
```

Response: `{ "id": "agent_xxx", "versionId": "ver_xxx", "version": 1 }`. Agent is stored; **no runtime is deployed yet** (dormant).

## 3. Optional: Deploy to Runtime

Backend may call `RuntimeAdapter.deploy(resolvedConfig)` to create/update the Bedrock AgentCore agent and tool gateways. Resolved config includes secrets resolved server-side (never logged). After deploy, `RuntimeDeployment` row is updated with `providerDeploymentId`.

## 4. Trigger: Cron Fires

Every Monday 09:00, the trigger engine evaluates cron triggers, finds this agent, and enqueues a run request:

- `AgentRun` row created: status `pending`, `triggerId` = cron trigger id.
- Job payload: `{ organizationId, agentId, agentVersionId, triggerType: "cron", input: { message: "Weekly market analysis", metadata: {} } }`.

## 5. Run Worker Picks Up Job

1. Load agent and version; get `AgentSpec` from version.
2. Resolve secrets (model key, SMTP, DB) via `SecretProvider.get`; build `ResolvedRuntimeConfig`. Do not log values.
3. Check budget: `maxSpendPerRunCents` and org spend limits.
4. Call `RuntimeAdapter.invoke(request, onEvent)`.
5. Adapter invokes Bedrock AgentCore; streams events (started, progress, tool_call, completed).
6. For each tool call (e.g. `queryResearchDatabase`, `fetchWebPage`), the **runtime** calls our tool gateway (or Bedrock’s gateway config points to our endpoints). We validate tenant, audit, rate limit, and optionally require approval for `sendReportEmail`.
7. When adapter returns `completed`: persist `resultSummary`, `usage`, `completedAt`; record `BillingEvent` (platform_fee, runtime_usage if not BYO, email_delivery if sent).
8. Deliver output: store result for UI; if outputChannels includes email, send via `EmailDelivery`; if webhook, POST to subscriber URL.
9. Mark run `completed`; clear any in-memory secrets.

## 6. User Sees Result

- **UI**: GET /api/runs?organizationId=...&agentId=... → list runs; GET /api/runs/:id → run details and result summary.
- **Email**: Recipient gets the report (from address and credentials from resolved secret).
- **Billing**: GET /api/organizations/:orgId/billing/usage?periodStart=...&periodEnd=... shows usage and cost for the run.

## 7. Security Checklist

- AgentSpec contained only `modelApiKeyRef` and tool `secretRefId`; no raw keys.
- Secrets resolved only in run worker; not in API response or logs.
- Tool gateway enforced org scope and approval for email.
- Billing events recorded for platform fee and usage; BYO key so model tokens could be zero cost from our side.
