<div align="center">

<img width="1280" height="720" alt="outpost (1)" src="https://github.com/user-attachments/assets/f7036758-0862-4941-828c-aedace29bbbc" />

# Outpost

**An agentic workspace: chat with an AI agent that draws on a canvas and writes docs, while your team works alongside it in real time.**

Built step by step in a YouTube tutorial on the **roadsidecoder** channel.<br />
## ▶ **Watch the tutorial:** https://youtu.be/vNXrFMSAsOA

</div>

## Project status

Outpost runs locally with Next.js. The first hosted deployment is planned for **Vercel Services**, with Next.js serving the site and calling NestJS for Groq inference over a private service binding. Docker Compose remains available for local testing with Redis.

Changes in this checkout:

- Configured the existing Supabase PostgreSQL and Prisma setup, including separate pooled and migration connections. Applied the checked-in migrations to the development database.
- Added Groq GPT-OSS 20B alongside Gemini, with streaming canvas and document tools and clearer provider error messages. Clerk workspace access and monthly prompt accounting stay in Next.js.
- Verified that an active personal Pro test subscription with Clerk's `pdf_export` feature unlocks PDF downloads. Team and Enterprise entitlements apply to workspaces owned by their organization.
- Added loading feedback for signed-in navigation, skipped a Clerk API round trip for returning users, and parallelized authorized workspace data and entitlement reads.
- Added an optional authenticated NestJS inference service, a shared Redis request limit, and a Docker Compose setup with health checks for all three services.

## Features

- **An AI agent that works on two surfaces.** Ask for "a database schema, documented" and it draws the ERD on the canvas and writes the spec in the doc. Name a surface ("just the doc") and it sticks to it.
- **A tldraw canvas** with a custom ERD table shape: editable columns, primary and foreign key badges, and arrows that snap to rows.
- **A block-based doc** (BlockNote) with real-time collaboration: live cursors and edits merged with Yjs over Supabase Realtime.
- **Real-time canvas collaboration** with live cursors, via tldraw sync.
- **Teams with Clerk Organizations:** everyone in an org can open any of its workspaces.
- **A dashboard** where you describe what you want to plan (typed or by voice) and land in a new workspace with the agent already working.
- **A kanban board** of workspaces with drag and drop.
- **Sharing:** public read-only links, plus PDF export of the doc and canvas.
- **Subscriptions with Clerk Billing:** per-seat team plans, usage tracking and plan limits.

## Tech stack

| Area                   | Choice                                                                         |
| ---------------------- | ------------------------------------------------------------------------------ |
| Framework              | [Next.js](https://nextjs.org) (App Router, Server Actions)                     |
| Auth, orgs and billing | [Clerk](https://clerk.com) (Organizations and Clerk Billing)                   |
| Database and realtime  | [Supabase](https://supabase.com) (Postgres and Realtime)                       |
| ORM                    | [Prisma](https://www.prisma.io)                                                |
| AI                     | [Vercel AI SDK](https://ai-sdk.dev) with Groq or Google Gemini                 |
| Optional local stack   | [NestJS](https://nestjs.com), [Redis](https://redis.io), and Docker Compose     |
| Planned web hosting    | [Vercel](https://vercel.com)                                                   |
| Canvas                 | [tldraw](https://tldraw.dev) and tldraw sync                                   |
| Docs                   | [BlockNote](https://www.blocknotejs.org) and [Yjs](https://yjs.dev)            |
| UI                     | [Tailwind CSS](https://tailwindcss.com) and [shadcn/ui](https://ui.shadcn.com) |

## Getting started

### Prerequisites

- Node.js 24 recommended (the version used by the Docker images)
- Free accounts on [Clerk](https://clerk.com), [Supabase](https://supabase.com), and either [Groq](https://console.groq.com) or [Google AI Studio](https://aistudio.google.com)

### 1. Install

```bash
git clone https://github.com/Hrushithar/Outpost-AI.git outpost
cd outpost
npm ci
```

The install also generates the Prisma client.

### 2. Environment variables

```bash
cp .env.example .env
```

Fill in `.env`. Each variable has a comment saying where to find it.

| Variable                                                           | Where it comes from                                                                           |
| ------------------------------------------------------------------ | --------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`            | Clerk dashboard → API keys                                                                    |
| `DATABASE_URL`                                                     | Supabase → Connect: the **pooled** connection string (port 6543), with `?pgbouncer=true`      |
| `DIRECT_URL`                                                       | Supabase → Connect: the **direct/session** connection string (port 5432), used for migrations |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase → Project Settings → API                                                             |
| `GROQ_API_KEY`                                                     | Groq Console → API keys. When configured, the agent uses `openai/gpt-oss-20b`.                |
| `GOOGLE_GENERATIVE_AI_API_KEY`                                     | Google AI Studio → API keys. Used when neither Groq option is configured.                     |
| `NEXT_PUBLIC_TLDRAW_SYNC_URL`                                      | Canvas WebSocket server base URL. An empty value uses tldraw's public demo rooms.             |
| `NEXT_PUBLIC_TLDRAW_LICENSE_KEY`                                   | Optional locally. Use a license valid for the hosted domain.                                  |

The four Clerk route settings in [`.env.example`](.env.example) point to `/sign-in`, `/sign-up`, and `/dashboard`. Keep the real `.env` private and out of Git.

If migrations connect but the app reports invalid database credentials, compare both connection strings in Supabase and URL-encode special characters in the password portion. For example, encode a literal dollar sign as `%24` so Next.js loads it correctly.

### 3. Database

Create the tables in your Supabase database:

```bash
npx prisma migrate deploy
```

### 4. Clerk setup

In the [Clerk dashboard](https://dashboard.clerk.com):

1. **Organizations:** enable them, with **Membership optional**, so people can also work in a personal account.
2. **Billing:** enable billing for **users** and **organizations**, and choose the **Clerk development gateway** (test payments, no Stripe account needed).
3. **Features** (Billing → Subscription plans → Features). The code checks these keys, so use them exactly:

   | Key                    | Purpose                                |
   | ---------------------- | -------------------------------------- |
   | `unlimited_workspaces` | Removes the 3-workspace limit          |
   | `public_sharing`       | Public read-only links                 |
   | `pdf_export`           | PDF export                             |
   | `agent_prompts_500`    | 500 agent prompts per seat per month   |
   | `agent_prompts_2000`   | 2,000 agent prompts per seat per month |

   You can add display-only features too (like "Voice input"). The code ignores keys it doesn't know. Never attach the five keys above to a Free plan.

4. **Plans** (monthly):

   | Plan       | Type                     | Key          | Price                  | Features                                   |
   | ---------- | ------------------------ | ------------ | ---------------------- | ------------------------------------------ |
   | Free       | user and org (default)   |              | $0                     | none of the five above                     |
   | Pro        | user                     | `pro`        | $12 / month            | the first four                             |
   | Team       | organization, seat-based | `team`       | $12 per member / month | the first four                             |
   | Enterprise | organization, seat-based | `enterprise` | $25 per member / month | the first three, plus `agent_prompts_2000` |

Free plans are limited to 20 agent prompts a month and 3 workspaces. These numbers live in `lib/plan-limits.ts`.

If a test subscription shows **Pro** as current but PDF export is locked, open **Billing → Subscription plans → User Plans → Pro → Features** and confirm it includes `pdf_export`. For an organization workspace, check the organization's active Team or Enterprise plan instead.

### 5. Supabase Realtime

Doc collaboration uses **public** Realtime broadcast channels. In your Supabase project's Realtime settings, make sure public (non-private) channels are allowed.

### 6. Run

```bash
npm run dev -- --hostname localhost
```

Open [http://localhost:3000](http://localhost:3000). To try collaboration, sign in with two different accounts in two browser windows (for example a normal and a private window).

## Project structure

```
app/
  page.tsx                  Landing page
  (main)/dashboard/         Prompt box and recent workspaces
  (main)/workspaces/        Kanban board of all workspaces
  (main)/workspace/[id]/    The workspace: doc, canvas and agent
  shared/[token]/           Public read-only view
  api/agent/                The agent: model provider, tools and prompt limits
actions/                    Server Actions (workspaces, docs, canvas, usage)
components/                 Shared UI (a page's own components live in its _components/ folder)
  EntityTable/              The custom ERD table shape for tldraw
hooks/                      Agent chat, collaborative doc and more
lib/
  agent-tools.ts            Every agent tool's description and schema
  agent-canvas.ts           Canvas tools, run in the browser
  agent-doc.ts              Doc tools, run in the browser
  billing.ts                Plan lookup from Clerk and prompt usage
  plan-limits.ts            Free limits and upgrade messages
  supabase-yjs-provider.ts  Syncs the doc over Supabase Realtime
prisma/                     Database schema and migrations
services/inference/         NestJS Groq streaming service and optional Redis request budget
tldraw-sync/                The canvas sync server (a Cloudflare Worker)
compose.yaml                Local Next.js, NestJS, and Redis containers
vercel.json                 Hosted Next.js and NestJS services, public routing, and private binding
```

**How the agent works:** the agent's tools have no server-side implementation. The model decides which tool to call, and the browser runs it against the live canvas and doc editors, so collaborators see changes appear in real time. Every request sends a compact summary of both surfaces, so the agent can edit what's already there.

## Local NestJS inference service

Next.js keeps sign-in, workspace permissions, agent tools, and prompt accounting. The optional NestJS service sends streaming Groq requests and returns the stream to Next.js. It listens on loopback and only accepts the configured internal bearer token.

From the repository root:

```bash
npm --prefix services/inference ci
npm --prefix services/inference run build
npm --prefix services/inference start
```

The service reads `GROQ_API_KEY` and `INFERENCE_SERVICE_TOKEN` from the private root `.env`. Generate a shared token using `openssl rand -hex 32` and store it in `INFERENCE_SERVICE_TOKEN`. Set `INFERENCE_SERVICE_URL=http://127.0.0.1:3101/v1` in the same file and restart Next.js. The service listens on port 3101 unless `INFERENCE_SERVICE_PORT` is set. Its local health endpoint is `http://127.0.0.1:3101/health`.

Start the service again whenever you restart your local stack. Without `INFERENCE_SERVICE_URL`, Next.js uses the original direct-provider setup. This service is intended for same-host development.

### Optional Redis request limit

When `INFERENCE_REDIS_URL` is set, NestJS shares a rolling 60-second request budget through Redis. Set `INFERENCE_REQUESTS_PER_MINUTE` to match your Groq request limit (default: 30). Service instances using the same Groq quota must share a Redis database and `INFERENCE_REDIS_KEY`. Redis stores short-lived request timestamps and random IDs. Groq still enforces its own token and daily limits.

For local development, start a disposable Redis container and set `INFERENCE_REDIS_URL=redis://127.0.0.1:6379` in the private root `.env` before starting NestJS:

```bash
docker run --rm --detach --name outpost-redis --publish 127.0.0.1:6379:6379 redis:8-alpine redis-server --save '' --appendonly no
```

If configured Redis becomes unavailable, the inference service returns 503 until it reconnects. Leaving the URL empty runs the inference service without the shared request limit.

## Run with Docker Compose

With Docker running, fill in the Clerk, Supabase, database, and Groq settings in the root `.env` and set `INFERENCE_SERVICE_TOKEN` to a private random token (for example, generate it with `openssl rand -hex 32`). Apply the Prisma migrations to your Supabase development database separately using the database setup command above.

From the repository root:

```bash
docker compose up --build --detach --wait
docker compose ps
```

Open [http://localhost:3001](http://localhost:3001). Set `OUTPOST_PORT` in `.env` to use a different host port. Compose starts and health-checks Next.js, NestJS and Redis. Only Next.js is published to the host, on loopback. Private settings are supplied at runtime. Rebuild after changing browser-facing `NEXT_PUBLIC_*` values.

The stack uses your existing Supabase database and Clerk development instance. Redis stores temporary request timestamps in this stack. Shut it down with `docker compose down`. The non-Docker development workflow remains available.

## Scaling up

Outpost runs on free tiers out of the box. As you grow, here's how to scale each piece:

| Today                                                                                                                                                                                 | To scale up                                                                                                                                                             |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Doc collaboration uses **public** Supabase Realtime channels.                                                                                                                         | Use private channels with Supabase Realtime Authorization, and connect Clerk to Supabase so clients join with their Clerk session.                                      |
| **PDF export** runs in the browser, so it's fast and costs no server time.                                                                                                            | Move export to the server if you want it enforced server-side too.                                                                                                      |
| Billing uses Clerk's **development gateway**.                                                                                                                                         | Connect your own Stripe account in Clerk before taking real payments.                                                                                                   |
| Clerk Billing is in public beta, and its components are **experimental**.                                                                                                             | `@clerk/nextjs` and `@clerk/ui` are pinned to exact versions. Keep them pinned, and test before upgrading.                                                              |

## Deploying on Vercel

Import the repository root as a [Vercel Services](https://vercel.com/kb/guide/vercel-services) project with Node.js 24. The root `vercel.json` defines the public Next.js app and the private NestJS inference service. Clients still send agent prompts to Next.js at `/api/agent`; Next.js authenticates the user and calls NestJS using the platform-injected `INFERENCE_SERVICE_ORIGIN` and a shared bearer token. NestJS calls Groq. PostgreSQL and document realtime stay in Supabase, and authentication and billing stay in Clerk.

1. [Import the repository](https://vercel.com/docs/git) with its root directory and the **Services** framework preset. Start with a Preview deployment backed by a Clerk development instance and a Supabase development database.
2. In [Vercel environment variables](https://vercel.com/docs/environment-variables), add `DATABASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, and `GROQ_API_KEY`. Copy the four Clerk route settings from `.env.example`. Set `INFERENCE_SERVICE_TOKEN` to a random token of at least 32 characters (for example, generate one with `openssl rand -hex 32`). Leave `INFERENCE_SERVICE_ORIGIN` for Vercel to inject. Leave the local `INFERENCE_SERVICE_URL`, `INFERENCE_SERVICE_HOST`, `INFERENCE_SERVICE_PORT`, and `OUTPOST_DOCKER_BUILD` unset on Vercel.
3. Apply migrations to the target database separately with `npx prisma migrate deploy`. Set `DIRECT_URL` in the environment where you run that command. The Vercel build generates the client through the existing install script.
4. Use the preview to check sign-in, workspace creation, agent output on both surfaces, and document and canvas PDF export under the intended plan.

Redis is optional on Vercel. To enable the shared request budget, set `INFERENCE_REDIS_URL` to a hosted Redis endpoint reachable by Vercel. Leave it unset to rely on Groq's API quotas and Outpost's existing monthly plan limits.

Before using the hosted app with real users or private workspace data:

- Configure a custom domain and the live Clerk keys in Vercel's Production environment. Recheck the production plan features, including `pdf_export`, and connect Stripe in Clerk for real payments. [Clerk's Vercel guide](https://clerk.com/docs/guides/development/deployment/vercel)
- Set `NEXT_PUBLIC_TLDRAW_LICENSE_KEY` to a [tldraw license](https://tldraw.dev/sdk-features/license-key) valid for the deployment domain. Host your own canvas sync and set its base URL in `NEXT_PUBLIC_TLDRAW_SYNC_URL`. The included Cloudflare Worker can be deployed with the following commands:

  ```bash
  cd tldraw-sync
  npm ci
  npx wrangler login
  npm run deploy
  ```

- Protect both collaboration surfaces before using private data. The current document channels are public, and the included canvas Worker routes by room ID without verifying workspace membership. Use authorized Supabase Realtime channels and authenticate canvas WebSocket connections. The public tldraw demo is for prototypes only.

## Verification

Development checks have covered lint, TypeScript, a production build, Clerk and PostgreSQL connectivity, Groq tool-call streaming, PDF download on the test Pro plan, and the Docker stack's health, database connectivity, and Redis request counting. A full signed-in regression pass and the first Vercel deployment are still pending.

## Scripts

| Command         | What it does               |
| --------------- | -------------------------- |
| `npm run dev`   | Start the dev server       |
| `npm run build` | Production build           |
| `npm run start` | Serve the production build |
| `npm run lint`  | Lint with ESLint           |
| `npm run seed -- you@email.com [org_id]` | Add demo workspaces (sign in once first) |

After changing `prisma/schema.prisma`, create and apply a migration, run `npx prisma generate`, and restart the dev server.

## License

[GPL-3.0](LICENSE). The PDF export uses BlockNote's [`@blocknote/xl-pdf-exporter`](https://www.blocknotejs.org/docs/features/export/pdf), which is GPL-3.0 licensed, so the whole project is too. You can use, change and share this code, including commercially, as long as your version stays open source under GPL-3.0. To use it in a closed-source product, remove the PDF exporter or get a [BlockNote commercial license](https://www.blocknotejs.org/pricing).
