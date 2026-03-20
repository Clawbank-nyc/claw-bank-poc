# Run indefinitely, spend visibility, and marketplace versioning — implementation

---

## Control plane (multi-tenant marketplace) — separate implementation

A **production-grade control plane** for an AI Agent Marketplace that does **not** execute agents on our servers (execution is delegated to e.g. Amazon Bedrock AgentCore) is implemented as follows. See also the main README section "Multi-tenant control plane".

| Deliverable | Location |
|-------------|----------|
| System architecture | `docs/ARCHITECTURE.md` |
| Sequence diagrams | `docs/SEQUENCES.md` |
| Billing and metering | `docs/BILLING_AND_METERING.md` |
| Security | `docs/SECURITY.md` |
| API reference | `docs/API.md` |
| Sample E2E flow | `docs/SAMPLE_E2E_FLOW.md` |
| Database schema (merge) | `prisma/schema-marketplace.prisma` |
| AgentSpec (Zod) | `lib/agent-spec/` |
| Runtime adapter interface + Bedrock stub | `lib/adapters/` |
| Secret provider abstraction + example | `lib/secrets/` |
| Tool wrappers (registry + definitions) | `lib/tools/` |
| Run orchestrator example | `lib/run/run-orchestrator.example.ts` |
| NestJS backend | `backend/` (agents, runs, triggers, secrets, billing) |
| Frontend (admin) | `app/marketplace/admin/` (agents list, create with spec, runs, billing) |

---

## 1. Implementation plan (summary)

- **Persistent session model**: New `IndefiniteSession` table; one active (running/paused/starting) session per agent; status lifecycle: starting → running ⇄ paused → stopping → stopped | failed.
- **Spend**: Per-agent total from `UsageLog`; session spend from `IndefiniteSession.sessionSpend` (cached from `UsageLog` where `sessionId` set). No double-counting: usage rows are written once per execution with optional `sessionId`.
- **Background execution**: Worker in `lib/indefinite-run-worker.ts` runs one “tick” per invocation: reconcile stale heartbeats → process stopping → run one iteration per running session (execute agent, update heartbeat, recompute session spend). Invoked by cron (e.g. `GET /api/cron/indefinite-worker`) or `scripts/run-indefinite-worker.ts` for local dev.
- **APIs**: Start (idempotent), Pause, Resume, Stop, GET session, GET spend, GET running list, GET session by id; publish creates new version with update notes.
- **UI**: My Agents — running section at top with badge, session cost, Pause/Stop; agent detail — spending block (total + session), Run indefinitely card (Start / Pause / Resume / Stop), polling for status/spend; Edit page for draft; Publish requires update notes and creates new immutable version.

## 2. Schema / models

- **IndefiniteSession**: `id`, `agentId`, `status`, `startedAt`, `endedAt`, `lastHeartbeatAt`, `iterationCount`, `sessionSpend`, `failureReason`, `workerMeta`. Relation to `Agent` and `UsageLog` (optional `sessionId`).
- **UsageLog**: Added optional `sessionId` → `IndefiniteSession`; when set, that row counts toward that session’s spend.
- **AgentVersion**: Added `publishedAt`, `updateNotes` (set when a version is published).

Migration: `npx prisma db push` (or create a migration) after pulling. No data backfill required.

## 3. Backend

- **Worker**: `lib/indefinite-run-worker.ts` — `runIndefiniteWorkerTick()`. Reconciles sessions with `lastHeartbeatAt` older than 2 minutes to `failed`; processes `stopping` → `stopped`; for each `running`/`starting` session runs one `executeAgent(…, { sessionId })`, then updates `lastHeartbeatAt`, `iterationCount`, and `sessionSpend` from `UsageLog` aggregate.
- **APIs**:
  - `POST /api/agents/[id]/indefinite/start` — idempotent; returns existing session if already active.
  - `POST /api/agents/[id]/indefinite/pause` — set status to paused.
  - `POST /api/agents/[id]/indefinite/resume` — set paused → running.
  - `POST /api/agents/[id]/indefinite/stop` — set status to stopped, set `endedAt`.
  - `GET /api/agents/[id]/indefinite` — current session for agent.
  - `GET /api/agents/[id]/spend` — `totalSpend` (all usage for agent), `sessionSpend` (from active session or 0).
  - `GET /api/agents/running` — list of running/paused sessions with agent info.
  - `GET /api/sessions/[sessionId]` — session details.
  - `GET|POST /api/cron/indefinite-worker` — run one tick; optional `Authorization: Bearer CRON_SECRET`.
- **Publish**: `POST /api/marketplace/publish` — body includes required `updateNotes`; creates new `AgentVersion` from current agent (draft), sets `publishedAt` and `updateNotes`, sets listing `activeVersion` to that version. Existing versions remain immutable.

## 4. Frontend

- **My Agents** (`app/agents/page.tsx`): Fetches `/api/agents` and `/api/agents/running`; shows running agents at top with Running/Paused badge, session cost, Pause/Stop (and Resume from detail); polls running every 5s.
- **Agent detail** (`app/agents/[id]/page.tsx`): Spending block (total + session) top-right; Run indefinitely card with Start; when session active shows Pause/Resume/Stop and status; polls spend/session every 4s when session active.
- **Edit** (`app/agents/[id]/edit/page.tsx`): Form for name, description, systemPrompt, workflow (JSON), config (JSON); PATCH to `/api/agents/[id]`. Edits apply to draft only; note shown that running session is unaffected until stop/start.
- **Publish** (`app/agents/[id]/publish/page.tsx`): Required “Update notes” field; publish creates new version from draft (no “live version” dropdown).

## 5. Styling / theme

- **globals.css**: Dark premium palette (e.g. `--term-bg: #0a0c14`), gradient CTA (`--gradient-from`, `--gradient-to`), `.btn-primary` gradient, `.btn-danger`, `.card`, `.card-running`, `.badge`, `.badge-running`, `.badge-paused`, `.badge-draft`, `.badge-published`.
- **Logo**: `components/Logo.tsx` — lightning bolt SVG in gradient box + “ClawBank”; used in layout header.
- **Layout**: Inter font, Logo + Nav; clean spacing and hierarchy.

## 6. API contract summary

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/api/agents/[id]/indefinite/start` | Start indefinite run (idempotent) |
| POST | `/api/agents/[id]/indefinite/pause` | Pause run |
| POST | `/api/agents/[id]/indefinite/resume` | Resume paused run |
| POST | `/api/agents/[id]/indefinite/stop` | Stop run |
| GET | `/api/agents/[id]/indefinite` | Get current session |
| GET | `/api/agents/[id]/spend` | Get total + session spend |
| GET | `/api/agents/running` | List running/paused sessions |
| GET | `/api/sessions/[sessionId]` | Get session by id |
| GET/POST | `/api/cron/indefinite-worker` | Run worker tick (cron) |
| PATCH | `/api/agents/[id]` | Update agent draft |
| POST | `/api/marketplace/publish` | Publish (requires `updateNotes`; creates new version) |

## 7. Migration notes

- Run `npx prisma db push` (or `prisma migrate dev`) after pulling. New tables/columns: `IndefiniteSession`, `UsageLog.sessionId`, `AgentVersion.publishedAt`, `AgentVersion.updateNotes`.
- For production: set `CRON_SECRET` and call `GET /api/cron/indefinite-worker` every 30–60s (Vercel Cron, GitHub Actions, or external cron).
- Local dev: run `npx tsx scripts/run-indefinite-worker.ts` in a separate terminal so the worker loop runs.

## 8. Edge-case notes

- **Refresh while running**: Session is in DB; UI refetches session and spend; running section and detail show correct state after load.
- **Multiple tabs**: All tabs poll same APIs; backend is source of truth; no conflict except duplicate Start (idempotent: returns existing session).
- **Duplicate Start**: Start is idempotent; returns existing session if agent already has active session.
- **Network disconnect during start/pause/stop**: UI may show loading; on reconnect, polling restores state; user can retry action.
- **Backend worker restart**: No in-memory loop; state is in DB. After deploy, run cron (or worker script) again; reconciliation marks stale sessions (heartbeat timeout) as failed.
- **Stale UI showing running when backend is dead**: Reconciliation marks session failed after 2 min without heartbeat; next poll shows failed/stopped.
- **Spend double-count after retries**: Each `executeAgent` call creates one `UsageLog` row; session spend is sum of those rows for that `sessionId`; no double-count.
- **Pause then Resume**: Pause sets status to paused; worker skips paused sessions; Resume sets status to running; next tick runs iteration.
- **Stop while iteration in progress**: Stop sets status to stopped immediately; worker does not run iterations for stopped sessions; any in-flight iteration completes and writes one more usage row (counted in session spend).
- **Orphaned running sessions after deploy**: Reconciliation marks them failed when heartbeat expires.
- **Race between pause/stop/start**: All mutations are DB updates; last write wins; worker reads current status each tick.
- **Editing agent while running**: Edits apply to draft; active session keeps using agent state from when it started; documented on edit page.
- **Publishing while run active**: Publish creates new version and sets listing `activeVersion`; running session is unchanged; new runs use new version when they resolve version.
- **Session cost reset on refresh**: Session spend is stored on `IndefiniteSession.sessionSpend` and recomputed from `UsageLog` each tick; no reset on refresh.
- **Indefinite run disappearing after refresh**: My Agents fetches `/api/agents/running` on load and polls; running section is populated from backend.
- **Failure recovery**: Heartbeat updated each tick; reconciliation job marks sessions with expired heartbeat as failed; UI shows failure reason.

## 9. Tests

See `__tests__/indefinite-session.test.ts` for:

- Session persistence across “refresh” (simulated by create then fetch).
- Duplicate start returns same session.
- Pause/stop semantics (status transitions).
- Spend aggregation (total vs session).
- Publish creates new version with update notes.
- Edit updates draft only (and optional session behavior note).

Reconciliation after worker “crash” is tested by creating a session, advancing time past heartbeat timeout, running tick, and asserting status is failed.

## 10. Assumptions

- One active indefinite session per agent (enforced by “return existing” on start and single active session per agent in worker).
- Execution runs in the same process as the API when using the cron route, or in a separate process when using the script; no distributed queue (e.g. Redis) required.
- SQLite is acceptable for dev/small scale; for high concurrency consider Postgres and a proper job queue.
- Auth: existing app uses demo user / no auth; ownership not enforced in API (as before).
- Version resolution: execution uses listing’s `activeVersion` or latest version when no listing; indefinite run uses agent’s current version at start of each iteration (from DB at tick time).
