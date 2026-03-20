# Sequence Diagrams

## 1. Create Agent & Optional Deploy

```
User          Frontend       API (NestJS)     AgentService    SpecValidator    SecretProvider    Adapter         Bedrock
  │               │                │                │                │                │                │                │
  │  Submit       │                │                │                │                │                │                │
  │  AgentSpec   │  POST /agents   │                │                │                │                │                │
  │─────────────>│───────────────>│                │                │                │                │                │
  │               │                │  create()     │                │                │                │                │
  │               │                │──────────────>│                │                │                │                │
  │               │                │               │  validate()    │                │                │                │
  │               │                │               │───────────────>│                │                │                │
  │               │                │               │  (no raw       │                │                │                │
  │               │                │               │   secrets)     │                │                │                │
  │               │                │               │<───────────────│                │                │                │
  │               │                │               │  resolve refs  │                │                │                │
  │               │                │               │  (exist, org)  │  get(ref)      │                │                │
  │               │                │               │────────────────────────────────>│ (metadata     │                │
  │               │                │               │<────────────────────────────────│  only)        │                │
  │               │                │               │  store Agent   │                │                │                │
  │               │                │               │  + Version     │                │                │                │
  │               │                │               │<───────────────│                │                │                │
  │               │                │               │  optional:     │                │                │                │
  │               │                │               │  deploy()      │                │  deploy(spec)  │                │
  │               │                │               │────────────────────────────────────────────────>│  Create/Update │
  │               │                │               │                │                │                │───────────────>│
  │               │                │               │                │                │                │<───────────────│
  │               │                │               │<────────────────────────────────────────────────│  deploymentId  │
  │               │                │<──────────────│                │                │                │                │
  │               │  201 + agent   │                │                │                │                │                │
  │<─────────────│<───────────────│                │                │                │                │                │
```

## 2. Trigger → Run → Result

```
Trigger       TriggerEngine    Queue         RunWorker      AgentService    SecretProvider    Adapter         Bedrock
  │                │              │               │                │                │                │                │
  │  (manual/      │              │               │                │                │                │                │
  │   cron/        │  evaluate    │               │                │                │                │                │
  │   webhook)     │  create      │  job          │                │                │                │                │
  │──────────────>│  AgentRun   │──────────────>│                │                │                │                │
  │                │  publish    │               │  consume       │                │                │                │
  │                │─────────────>│               │<──────────────│                │                │                │
  │                │              │               │  load spec +   │                │                │                │
  │                │              │               │  version       │  getAgent()    │                │                │
  │                │              │               │───────────────>│                │                │                │
  │                │              │               │<───────────────│                │                │                │
  │                │              │               │  resolve       │  get(secretRef) │                │                │
  │                │              │               │  secrets       │<───────────────│                │                │
  │                │              │               │────────────────────────────────>│                │                │
  │                │              │               │<────────────────────────────────│ (values       │                │
  │                │              │               │  invoke        │  only in       │  memory)       │                │
  │                │              │               │  runtime       │  invoke(spec,  │                │                │
  │                │              │               │────────────────────────────────────────────────>│  creds)        │
  │                │              │               │                │                │                │───────────────>│
  │                │              │               │  stream        │                │                │  logs/events   │
  │                │              │               │<────────────────────────────────────────────────│<───────────────│
  │                │              │               │  persist       │                │                │                │
  │                │              │               │  result,       │                │                │                │
  │                │              │               │  usage,        │                │                │                │
  │                │              │               │  billing       │                │                │                │
  │                │              │               │  deliver      │                │                │                │
  │                │              │               │  (UI/email/    │                │                │                │
  │                │              │               │   webhook)     │                │                │                │
  │                │              │               │  mark complete │                │                │                │
```

## 3. Run Result Delivery

```
RunWorker      AgentRun DB    BillingService    WebhookDelivery    EmailDelivery    Frontend (SSE/poll)
  │                │                │                    │                  │                  │
  │  persist       │                │                    │                  │                  │
  │  result        │                │                    │                  │                  │
  │──────────────>│                │                    │                  │                  │
  │  record        │                │                    │                  │                  │
  │  BillingEvent  │  record        │                    │                  │                  │
  │───────────────│───────────────>│                    │                  │                  │
  │  if webhook    │                │  POST callback     │                  │                  │
  │  output        │                │───────────────────>│                  │                  │
  │  if email      │                │  send              │                  │                  │
  │  output        │                │─────────────────────────────────────>│                  │
  │  run complete  │                │                    │  run updated     │                  │
  │  event         │                │                    │                  │  GET /runs/:id   │
  │─────────────────────────────────────────────────────────────────────────────────────────>│
```

## Event Payload (Trigger → Run)

```json
{
  "eventType": "agent.run.requested",
  "traceId": "uuid",
  "timestamp": "ISO8601",
  "payload": {
    "organizationId": "org_xxx",
    "agentId": "agent_xxx",
    "agentVersionId": "ver_xxx",
    "triggerId": "trigger_xxx",
    "triggerType": "manual | cron | webhook | agent | api",
    "input": {
      "message": "user prompt or webhook body",
      "metadata": {}
    },
    "correlationId": "uuid"
  }
}
```
