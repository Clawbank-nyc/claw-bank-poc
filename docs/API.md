# Control Plane API (NestJS)

Base URL: `http://localhost:4000/api` (when backend is run via `cd backend && npm run start:dev`).

All endpoints are REST. In production, protect with JWT; extract `organizationId` from token and enforce on every request.

## Agents

| Method | Path | Description |
|--------|------|-------------|
| POST | /agents | Create agent (body: organizationId, name, description?, spec) |
| PUT | /agents/:id | Update agent (body: name?, description?, spec?) |
| GET | /agents | List agents (query: organizationId) |
| GET | /agents/:id | Get agent and current version spec |
| POST | /agents/:id/versions | Create new version (body: spec, updateNotes?) |
| POST | /agents/validate-spec | Validate AgentSpec (body: spec) |

## Runs

| Method | Path | Description |
|--------|------|-------------|
| POST | /runs | Create run (body: organizationId, agentId, agentVersionId?, triggerType, input) |
| GET | /runs | List runs (query: organizationId, agentId?) |
| GET | /runs/:id | Get run details |
| POST | /runs/:id/cancel | Cancel run |

## Triggers

| Method | Path | Description |
|--------|------|-------------|
| POST | /agents/:agentId/triggers | Create trigger (body: type, config, isEnabled?) |
| GET | /agents/:agentId/triggers | List triggers |
| PUT | /agents/:agentId/triggers/:id | Update trigger |
| DELETE | /agents/:agentId/triggers/:id | Delete trigger |

## Secrets

| Method | Path | Description |
|--------|------|-------------|
| POST | /organizations/:organizationId/secrets | Create secret (body: key, value) — value never returned |
| GET | /organizations/:organizationId/secrets | List secret metadata (id, key only) |
| DELETE | /organizations/:organizationId/secrets/:id | Delete secret |

## Billing

| Method | Path | Description |
|--------|------|-------------|
| GET | /organizations/:organizationId/billing/events | List events (query: runId?, from?, to?) |
| GET | /organizations/:organizationId/billing/usage | Usage for period (query: periodStart, periodEnd) |
| GET | /organizations/:organizationId/billing/summary | Current period summary |

## Deployment (future)

| Method | Path | Description |
|--------|------|-------------|
| GET | /agents/:id/deployment | Get deployment status for current version |
| POST | /agents/:id/deploy | Deploy/update runtime for current version |
