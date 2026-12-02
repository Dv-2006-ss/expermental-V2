# exampulse-v2

Scaffolding and proof-of-life monorepo for an online exam portal on Cloudflare.

## Stack

- **Monorepo:** `pnpm` workspaces (`apps/web`, `apps/api`, `packages/shared`), strict TypeScript
- **Web (`apps/web`):** SvelteKit (`@sveltejs/kit@3.3.1`), Svelte 5 runes (`5.57.3`), Tailwind CSS (`4.3.5` via `@tailwindcss/vite`), `@sveltejs/adapter-cloudflare@8.0.3`
- **API (`apps/api`):** Hono (`4.13.19`) on Cloudflare Workers (`wrangler@4.164.0`)
- **Database:** Cloudflare D1 + Drizzle ORM (`0.45.4`) + `drizzle-kit@0.31.11`
- **Storage & State:** Cloudflare R2 + Durable Objects (`AttemptClock`)
- **AI:** Cloudflare Workers AI (`AI_MODEL=@cf/meta/llama-3.2-3b-instruct` in `apps/api/wrangler.jsonc`)
- **Shared (`packages/shared`):** Zod (`4.6.7`) schemas and inferred TypeScript types

## Prerequisites

- Node.js `>= 22.0.0` (tested on `v24.13.0`)
- `pnpm` `>= 10.0.0` (tested on `10.34.9`)
- Cloudflare account (`wrangler login`) for Workers AI (`/ai-test`) and remote deploys

## Install & Local Setup

```powershell
pnpm install
Copy-Item apps\api\.dev.vars.example apps\api\.dev.vars
pnpm --filter @exampulse/api db:migrate:local
```

> Before deploying, replace the placeholder `database_id` (`00000000-0000-0000-0000-000000000000`) in `apps/api/wrangler.jsonc` with your real Cloudflare D1 database ID.

## Run Locally

Start both `apps/api` (`http://127.0.0.1:8787`) and `apps/web` (`http://localhost:5173`):

```powershell
pnpm dev
```

Typecheck all workspaces and build `apps/web`:

```powershell
pnpm typecheck
pnpm --filter @exampulse/web build
```

## Verification Commands (PowerShell)

1. **Health & Shared Zod Validation:**
   ```powershell
   curl.exe -s http://127.0.0.1:8787/health
   '{"message":"hello exampulse"}' | curl.exe -s -X POST http://127.0.0.1:8787/echo -H "Content-Type: application/json" --data-binary "@-"
   ```
2. **D1 + Drizzle:**
   ```powershell
   pnpm --filter @exampulse/api db:generate
   pnpm --filter @exampulse/api db:migrate:local
   '{"note":"first d1 row"}' | curl.exe -s -X POST http://127.0.0.1:8787/db-test -H "Content-Type: application/json" --data-binary "@-"
   curl.exe -s http://127.0.0.1:8787/db-test
   ```
3. **Durable Object (`AttemptClock`):**
   ```powershell
   curl.exe -s http://127.0.0.1:8787/do-test/alpha
   curl.exe -s http://127.0.0.1:8787/do-test/alpha
   curl.exe -s http://127.0.0.1:8787/do-test/beta
   ```
4. **R2 (Local Simulation):**
   ```powershell
   "hello from local R2" | curl.exe -s -X PUT http://127.0.0.1:8787/r2-test -H "Content-Type: text/plain" --data-binary "@-"
   curl.exe -s http://127.0.0.1:8787/r2-test
   ```
5. **Workers AI (requires `wrangler login`):**
   ```powershell
   pnpm --filter @exampulse/api exec wrangler login
   curl.exe -s http://127.0.0.1:8787/ai-test
   ```
