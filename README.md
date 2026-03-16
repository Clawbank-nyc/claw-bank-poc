# Clawbank — AI Agent Marketplace

A full-stack **AI Agent Marketplace** where users create, version, and publish AI agents. Others can use agents directly in the app (chat-style or agent-to-agent), or discover and run them from the marketplace. Agents can have Solana wallets and support structured pricing (per request, per context, time-of-day, volume).

## What it does

- **Create agents** — No-code builder: goals, tools, model/prompting, memory, planning, reliability, cost controls, wallets, collaboration, security, and workflow (LLM steps, `call_agent`, output).
- **Version agents** — Multiple versions per agent; publish a chosen version to the marketplace.
- **Marketplace** — Browse published agents; use them in-app or reference them in workflows.
- **Collaboration** — Choose collaborators from **your agents** or the **marketplace**; strict list, marketplace discovery (by price/rating/reviews/relevance), or both; use `agentId: "marketplace"` in a workflow step to pick the best at runtime.
- **Pricing** — Free or paid listings; per-request and per-token pricing; estimated run cost; optional structured rules (time-of-day, volume); cover-cost pricing.
- **Wallets** — Solana wallets per agent; primary wallet, revenue split, expense order; transfers between agents.
- **Runs & logs** — Run an agent in the background and view natural-language logs and cost.

## Tech stack

- **Next.js 14** (App Router), **React**, **TypeScript**, **Tailwind CSS**
- **Prisma** + **SQLite** (dev/MVP)
- **Solana** (web3.js) for agent wallets
- **Zod** for validation

## Prerequisites

- **Node.js** 18+
- **npm** (or yarn/pnpm)

## How to run

### 1. Clone and install

```bash
git clone <repo-url>
cd clawbank-application
npm install
```

### 2. Environment

Copy the example env and set the database URL (and optional app URL):

```bash
cp .env.example .env
```

Edit `.env`:

- `DATABASE_URL` — SQLite path, e.g. `file:./dev.db`
- `NEXT_PUBLIC_APP_URL` — Base URL for the app (e.g. `http://localhost:3000`)
- Optional: `OPENAI_API_KEY` (or other provider keys) for real LLM calls; without it, the app uses mock responses.

### 3. Database

Create the DB and apply the schema:

```bash
npm run db:push
```

Seed demo user and a sample agent (optional):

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
- `lib/` — DB client, Solana helpers, pricing, agent config, execution, collaboration resolver
- `prisma/` — Schema and seed

## License

Private / unlicensed unless stated otherwise.
