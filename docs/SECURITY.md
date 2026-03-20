# Security Considerations

## Secrets

- **Never in AgentSpec** — AgentSpec contains only `SecretReference` IDs (e.g. `secretRef: "sec_abc123"`). Raw values are never stored in agent config, version store, or prompts.
- **Resolution** — Secrets are resolved server-side only in the Run Worker when building the payload for the runtime adapter. Resolved values stay in memory and are passed to the adapter; they are never logged or returned to the API response.
- **Storage** — Secret provider (e.g. AWS Secrets Manager, Vault) stores encrypted secrets. Our DB stores only SecretReference rows with: orgId, key/id, providerId (e.g. ARN), and metadata (key name, rotation hint). No value column.
- **Redaction** — All log and trace pipelines redact known secret patterns and `SecretReference` IDs from log payloads. Adapter and tool gateway logs must not emit credentials.

## Multi-Tenancy

- **Isolation** — Every API that loads an agent, run, or trigger must verify that the resource’s organizationId matches the authenticated user’s organizationId.
- **Runtime** — The runtime adapter receives tenant ID and must configure isolated sessions (e.g. Bedrock AgentCore session tags). Tool gateways receive org/user context and must scope data access.

## Tool Security

- **Narrow wrappers** — Agents do not get raw DB credentials or arbitrary HTTP. They get tool names like `queryResearchDatabase`, `sendReportEmail`, `postSlackMessage`. Each tool has a defined input schema and server-side implementation that enforces limits and auth.
- **Auth mode** — Each tool binding specifies how it is authenticated (e.g. org-level OAuth, per-run token). Credentials are injected by the control plane into the gateway, not into the agent prompt.
- **Audit** — Every tool invocation is logged (toolId, runId, orgId, timestamp, input hash or sanitized params). No raw secrets in audit logs.
- **Rate limiting** — Per-org and per-agent rate limits on tool calls to prevent abuse.
- **Approval** — Optional approval policy per tool (e.g. “email requires human approval”). Run is paused until approval is recorded.

## Input Validation

- **AgentSpec** — Validated with a strict schema (Zod). Reject unknown fields and invalid references. Ensure all `secretRef` values exist and belong to the org.
- **Triggers** — Webhook payloads are size-limited and validated. Cron expressions are validated. Agent-to-agent triggers require the caller agent to be in the same org or allowlist.

## API Security

- **Auth** — JWT or session; claims include organizationId and userId. All mutation and read endpoints enforce org scope.
- **RBAC** — Optional: roles per user (admin, member, viewer) and per-agent (owner, can run, can view). Default: user can only access resources in their org.
- **Idempotency** — Run creation and billing events support idempotency keys where applicable to avoid double charge on retries.

## Observability Without Leakage

- **Structured logs** — Include traceId, runId, orgId, but never secrets or full prompt content (optional: hash or length).
- **Traces** — Span names and attributes must not include PII or secrets. Use correlation IDs to join with run history in our DB.
