# Clawbank — AI Agent Marketplace

**Repository:** [github.com/densub/claw-bank-poc](https://github.com/densub/claw-bank-poc)

A full-stack **AI Agent Marketplace** where users create, version, and publish AI agents. Others can use agents directly in the app (chat-style or agent-to-agent), or discover and run them from the marketplace. Agents can have Solana wallets and support structured pricing (per request, per context, time-of-day, volume).

## What it does

- **Create agents** — No-code builder: goals, tools, model/prompting, memory, planning, reliability, cost controls, wallets, collaboration, security, and workflow (LLM steps, `call_agent`, output).
- **Version agents** — Multiple versions per agent; publish a chosen version to the marketplace.
- **Marketplace** — Browse published agents; use them in-app or reference them in workflows.
- **Collaboration** — Choose collaborators from **your agents** or the **marketplace**; strict list, marketplace discovery (by price/rating/reviews/relevance), or both; use `agentId: "marketplace"` in a workflow step to pick the best at runtime.
- **External agents/connectors** — Register non-marketplace agents (MCP servers, webhook services, GitHub/email automations) and invoke them from workflows with `agentId: "external:<connector-id>"`.
- **Pricing** — Free or paid listings; per-request and per-token pricing; estimated run cost; optional structured rules (time-of-day, volume); cover-cost pricing.
- **Wallets** — Solana wallets per agent; primary wallet, revenue split, expense order; transfers between agents.
- **Runs & logs** — Run an agent in the background and view natural-language logs and cost.
- **Escrow & evaluator** — Contractible agent-to-agent jobs: agreed spec (task, rubric, evaluator, threshold), escrow, work submission, independent evaluation, settlement. See [Escrow & evaluator design](#escrow--evaluator-design) below.
- **Agents as MCP servers** — Every agent is exposed as an [MCP](https://modelcontextprotocol.io)-compatible server: it advertises **tools** (run, get_info, list_capabilities, capabilities_detail) so clients can discover what the agent can do and invoke it by need. See [Agents as MCP servers](#agents-as-mcp-servers) below.

## Tech stack

- **Next.js 14** (App Router), **React**, **TypeScript**, **Tailwind CSS**
- **Prisma** + **PostgreSQL** (Supabase-ready)
- **Solana** (web3.js) for agent wallets
- **Zod** for validation

### Multi-tenant control plane (optional)

A production-grade **control plane** design is provided for an AI Agent Marketplace that delegates execution to a third-party runtime (e.g. Amazon Bedrock AgentCore):

- **Docs**: `docs/ARCHITECTURE.md`, `docs/SEQUENCES.md`, `docs/BILLING_AND_METERING.md`, `docs/SECURITY.md`, `docs/API.md`, `docs/SAMPLE_E2E_FLOW.md`
- **Canonical AgentSpec**: `lib/agent-spec/` (Zod schema; no raw secrets)
- **Runtime adapter**: `lib/adapters/` (interface + Bedrock stub)
- **Secrets**: `lib/secrets/` (provider abstraction + example)
- **Tools**: `lib/tools/` (narrow wrappers: sendReportEmail, postSlackMessage, queryResearchDatabase, etc.)
- **Run orchestrator**: `lib/run/run-orchestrator.example.ts`
- **NestJS backend**: `backend/` — REST API for agents, runs, triggers, secrets, billing. Run with `cd backend && npm install && npm run start:dev` (port 4000).
- **DB schema (merge)**: `prisma/schema-marketplace.prisma` — Organization, MarketplaceAgent, AgentTrigger, Secret, BillingEvent, etc.

### Production deploy (Google Cloud Run)

- **Frontend** (Next.js): Docker image + Cloud Run service **`clawbank-frontend`**
- **Backend** (NestJS in `backend/`): separate image + Cloud Run service **`clawbank-backend`**
- **Supabase**: unchanged — auth + Postgres outside GCP
- **CI/CD**: GitHub Actions builds both images on push to `main` and deploys to project **`clawbank`** (default region **`us-east1`**)
- **Global external ALB (optional)**: Terraform in **`deploy/terraform/`** — set `TF_STATE_BUCKET` (+ optional `LB_*` hostnames) to provision a managed HTTPS load balancer in CI. See **`deploy/terraform/README.md`**.

Full setup (GCP auth, secrets, env vars): **[`docs/DEPLOY_CLOUD_RUN.md`](docs/DEPLOY_CLOUD_RUN.md)**  
GitHub Actions secrets/variables + `gh` sync from `.env`: **[`docs/GITHUB_SECRETS.md`](docs/GITHUB_SECRETS.md)**

## Prerequisites

- **Node.js** 18+
- **npm** (or yarn/pnpm)

## How to run

### 1. Clone and install

```bash
git clone https://github.com/densub/claw-bank-poc.git
cd claw-bank-poc
npm install
```

### 2. Environment

Copy the example env and set the database URL:

```bash
cp .env.example .env
```

Edit `.env`:

- `DATABASE_URL` — PostgreSQL connection string (Supabase Postgres in production)
- `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` — hosted auth (Supabase Auth)
- Public site origin for redirects is **not** configured via env — it comes from the **browser** and **request headers** (`Host`, `X-Forwarded-*`) on the server.
- `AUTH_MAX_SESSION_SECONDS` — optional wall-clock session cap (default 7 days); see `docs/AUTH.md`
- `CRON_SECRET` — **required in production** for `/api/cron/*`
- Optional backend CORS lock-down: `CORS_ORIGINS=http://localhost:3000,http://127.0.0.1:3000`
- Optional: `OPENAI_API_KEY` (or other provider keys) for real LLM calls; without it, the app uses mock responses.

### Hosted auth (prod-ready, free-tier friendly)

Recommended provider: **Supabase Auth** (cloud-hosted), because it is easy to integrate in Next.js and has a strong free tier for new products.

1. Create a Supabase project.
2. In Supabase Dashboard -> Authentication -> URL Configuration:
   - Site URL: `http://localhost:3000`
   - Redirect URLs: `http://localhost:3000/auth/callback` (add production URLs when you deploy)
3. Enable **Email**, **Google**, and **GitHub** providers (OAuth apps as needed).
4. Copy project URL and **anon** key into `.env`.
5. Start app and backend:
   - `npm run dev`
   - `cd backend && npm run start`

**Strict auth:** nearly all routes (including `/`, `/agents`, `/workflow`, and `/api/*` except `GET /api/marketplace` and `/api/cron/*`) require a valid session. Unauthenticated visitors are sent to **login** instead of the home marketplace UI. Details: [`docs/AUTH.md`](docs/AUTH.md).

### 3. Database

Supabase Postgres + Prisma: see [`docs/SUPABASE_PRISMA.md`](docs/SUPABASE_PRISMA.md) (pooled `DATABASE_URL`, `DIRECT_URL`, and why Prisma CLI uses `.env`).

Create the DB and apply the schema:

```bash
npm run db:push
```

Seed demo data: 2 users, 25+ agents (varied configs), 18 marketplace listings, and 10 workflows (optional):

```bash
npm run db:seed
```

### 4. Start the app

**Development:**

```bash
npm run dev
```

Then open [http://localhost:3000](http://localhost:3000) (or the port Next.js prints).

**Production build:**

```bash
npm run build
npm start
```

## Scripts

| Command           | Description                |
|-------------------|----------------------------|
| `npm run dev`     | Start Next.js dev server    |
| `npm run build`   | Production build            |
| `npm start`       | Run production server       |
| `npm run lint`    | Run ESLint                  |
| `npm run db:push` | Apply Prisma schema to DB   |
| `npm run db:seed` | Run seed script             |
| `npm run db:generate` | Regenerate Prisma client |

## Project layout

- `app/` — Next.js App Router pages and API routes
- `lib/` — DB client, Solana helpers, pricing, agent config, execution, collaboration resolver, job spec, agent MCP
- `prisma/` — Schema and seed

---

## Agents as MCP servers

Agent-to-agent communication is not only **function-call style** (workflow `call_agent` steps). Every agent is also an **MCP server**: it exposes **tools** and **capabilities** so a **client** (another agent, an app, or an MCP-enabled LLM) can discover what the agent can do and use it according to its needs.

### Endpoint

Each agent has an MCP-compatible JSON-RPC 2.0 endpoint:

- **`POST /api/agents/:id/mcp`**

The body is a JSON-RPC 2.0 request with `method` and `params`.

### Protocol: tools/list and tools/call

- **`tools/list`** — Returns the list of tools this agent exposes. No params required.
- **`tools/call`** — Invokes a tool by `name` with `arguments`. Params: `name`, `arguments`, and optionally `consumerId`, `consumerType` (for usage attribution).

### Tools every agent exposes

| Tool | Description |
|------|-------------|
| **run** | Run the agent with a `message` (and optional `version`). Returns the agent’s response. Use for task execution or single-turn interaction. |
| **get_info** | Get the agent’s name, description, goal, role, enabled tool types, and collaboration mode. Use to decide how to use the agent. |
| **list_capabilities** | List what the agent can do: enabled tool types (api, browser, database, code, etc.), collaboration and marketplace discovery. |
| **capabilities_detail** | Optional `tool_type` argument: get a short description of a specific capability (e.g. `api`, `browser`). |

So the **client** can:

1. Call **tools/list** to see available tools.
2. Call **get_info** or **list_capabilities** to understand the agent.
3. Call **run** with a message when it needs the agent to perform work.

### Example: list tools

```bash
curl -X POST http://localhost:3000/api/agents/<agentId>/mcp \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}'
```

### Example: run the agent

```bash
curl -X POST http://localhost:3000/api/agents/<agentId>/mcp \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"run","arguments":{"message":"Summarize the key points of agent-to-agent payments."}}}'
```

Any MCP client (e.g. Claude Desktop, other MCP-enabled apps) can point at `https://<your-app>/api/agents/<id>/mcp` and use the agent as a tool server. Workflow `call_agent` steps remain supported; the MCP layer adds **discovery and standard tool invocation** so agents are usable according to the client’s needs.

---

## Escrow & evaluator design

Smart contracts are good at **holding funds and releasing them by rule**; they are **not** good at judging nuanced offchain quality. They run deterministic code onchain; when they need outside facts, they rely on an **oracle** or other external attestation. So the stronger design is not:

- **Agent A → Agent B → smart contract** (contract cannot decide “is this summary good?”)

but:

- **Agent A → spec/benchmark → Agent B → evaluator/oracle → smart contract**

The contract should decide something **narrow and safe**: *“Did the approved evaluator submit a passing result according to the agreed rubric?”* That is realistic for blockchain.

### Flow

1. **Agreement phase**  
   Agent A (client) and Agent B (worker) agree on a **machine-readable job spec** before funds are locked. The spec includes:
   - Task description
   - Payment and deadline
   - **Evaluation rubric** (what “good” means)
   - **Evaluator identity** (which agent or service scores the work)
   - **Pass threshold** (e.g. score ≥ 0.90)
   - **Dispute path** and fallback (e.g. human arbitrator or second evaluator)

2. **Escrow creation**  
   Agent A deposits funds into the smart contract. The contract stores:
   - Job spec hash (immutable reference to the agreed terms)
   - Evaluator address (or identifier)
   - Timeout / deadline
   - Payout rules

3. **Work submission**  
   Agent B submits the deliverable, or a **hash / URI** pointing to it.

4. **Independent evaluation**  
   A **benchmarker agent**, validator service, or oracle network evaluates the output against the **agreed rubric** and posts a **signed result** or onchain attestation. The contract does not inspect the deliverable itself; it trusts the evaluator’s attestation.

5. **Settlement**  
   - If **score ≥ threshold** → release funds to Agent B.  
   - If not → refund Agent A or enter dispute.

### Mutual confidence

- **Agent A** needs confidence that quality is measured **objectively** (fixed rubric, known evaluator).
- **Agent B** needs confidence that the **benchmark is known in advance** and cannot be changed unfairly.

So the **benchmark is part of the contract terms**, ideally as a **hashed spec**:

- Required output format (e.g. JSON schema)
- Minimum score / pass threshold
- Test cases or criteria (e.g. coverage ≥ 95%, hallucination rate ≤ 2%)
- Penalties and dispute handling
- Who evaluates and how disputes are handled

Instead of a vague condition like *“deliver valid output”*, you want **contractible** terms, for example:

- “Deliver JSON matching schema X”
- “Factual precision ≥ 0.92 on benchmark set Y”
- “Latency under 8 seconds”
- “No PII leakage”
- “Pass evaluator E’s signed attestation”

### Example contract terms

```text
Job:
  Task: summarize 100 resumes
  Output schema: fixed JSON format
  Quality rubric:
    coverage >= 95%
    hallucination rate <= 2%
    schema validity = 100%
    duplicate handling = required
  Evaluator: BenchmarkAgent_v1
  Pass threshold: 0.90
  Payment: 50 USDC
  Dispute window: 24 hours
  Fallback: human arbitrator or second evaluator
```

The **smart contract** then only needs a small set of fields:

- `escrow_amount`
- `client_wallet`
- `worker_wallet`
- `evaluator_wallet`
- `job_spec_hash`
- `pass_threshold`
- `deadline`
- `status`

The **evaluator** submits something like:

- `job_id`
- `score` (e.g. 0.93)
- `passed` (true/false)
- `result_hash`
- `signature`

and the contract **releases payment** if `passed === true` (and optionally verifies the signature / attestation).

### Clean architecture

| Layer | Responsibility |
|--------|-----------------|
| **Smart contract** | Escrow, settlement rules, deadlines, evaluator registry, dispute logic |
| **Offchain evaluator** | Runs benchmark, measures quality, signs result |
| **Oracle / attestation bridge** | Delivers the evaluator result to chain |
| **Agents** | Agent A defines job and funds escrow; Agent B performs work; Evaluator agent scores output |

Contracts handle **trusted settlement logic**; oracles and external compute bring in **real-world data or computation** the chain cannot do natively.

### Stake (optional refinement)

To strengthen incentives, both sides can stake:

- **Agent B (worker)** stakes collateral to signal confidence; if the work is fraudulent or fails evaluation, part of the stake can be slashed.
- **Evaluator** may stake reputation or a bond; if the evaluator is provably malicious, stake can be slashed.

This makes the system design and smart-contract security requirements higher but aligns incentives.

### Implementation in this repo

- **Data model** (Prisma): `JobEscrow` (client, worker, evaluator, task, rubric, pass threshold, payment, deadline, dispute window, spec hash, status), `WorkSubmission` (deliverable URI/hash), `Evaluation` (score, passed, result hash, attestation).
- **Types** (`lib/job-spec.ts`): `JobSpec`, `QualityRubricEntry`, `jobSpecHash()`, `EvaluationAttestation`.
- Escrow **status** lifecycle: `draft` → `agreed` → `funded` → `work_submitted` → `evaluated` → `settled` (or `disputed` / `refunded`).

The onchain contract (when deployed) would mirror these rules: hold funds, accept only the designated evaluator’s attestation, and release or refund by rule.

---

## License

Private / unlicensed unless stated otherwise.
