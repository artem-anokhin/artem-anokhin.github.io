# FocusAI AI proxy (demo)

A tiny proxy between the static app and the Gemini API. The key lives only here, never in the app or in git.
No npm dependencies: plain `fetch`. Runs as a Cloudflare Worker or locally on Node 24+.

## What it does

| Endpoint | Body | Answer `data` |
|---|---|---|
| `POST /v1/parse-story` | `{ text }` | `{ facts, goals, spheres, questions, mode? }` — «Я понял так» |
| `POST /v1/day-draft` | `{ texts: string[] }` | `{ facts, kb_id? }` — evening draft in «Скажи Фоку» |
| `POST /v1/explain-insight` | `{ text, metric, days }` | `{ text, kb_id }` — «Ответ AI» under an Открытие |
| `GET /health` | — | `{ ok, ai, models }` |

Every answer is `{ mode: "ai", model, data }` or `{ mode: "no-ai", reason }`. On `no-ai` the app uses its templates.

- **Model chain** from `AI_MODELS` (comma-separated, first = preferred; Gemini 2.5 is closed to new keys). On `429`:
  per-minute limit → wait (`retryDelay`, max 10 s) and retry once; per-day limit → the model is skipped until
  the daily reset (≈ 08:00 UTC) and the next one is tried. Errors and invalid answers also move down the chain.
  The last link is the no-AI mode — the app keeps working.
- **Knowledge base** (`kb.json`, mirrors `src/lib/library.ts`; a test keeps them in sync) goes into the prompt whole.
  Day drafts may and explanations must return `kb_id`; an id that is not in the base discards the answer.
  The app checks the id once more.
- **Model log**: one JSON line per call — `{"t":"ai","task","model","status","valid"|"limit"|"error","ms"}`. Texts are never logged.
- Crisis words are caught in the app **before** any request (`src/lib/crisis.ts`); such text never reaches the proxy.

## Run locally

```bash
cp ai-proxy/.dev.vars.example ai-proxy/.dev.vars   # put your GEMINI_API_KEY there (file is git-ignored)
node ai-proxy/server.mjs                           # http://localhost:8787 (PORT to change)
curl localhost:8787/health
```

Then point the app at it — `.env.local` in the repo root (git-ignored):

```bash
NEXT_PUBLIC_AI_PROXY_URL=http://localhost:8787
```

and `npm run dev`. Empty or missing variable = no-AI mode. Without a key the proxy itself answers `no-ai`.

For a production build the proxy origin is added to the page's CSP `connect-src` automatically.

## Deploy (Vercel)

A second Vercel project from the same repository: **Root Directory** `ai-proxy`, Framework Preset **Other**,
no build command. `api/index.ts` + `vercel.json` route every path to the worker.
Environment variables: `GEMINI_API_KEY` (secret), optional `AI_MODELS`, `ALLOWED_ORIGIN` = the site's URL.
Then set `NEXT_PUBLIC_AI_PROXY_URL` in the site project to the proxy URL and redeploy the site.

## Deploy (Cloudflare Workers)

```bash
cd ai-proxy
npx wrangler login
npx wrangler secret put GEMINI_API_KEY      # paste the key; it is stored only in Cloudflare
# optional: set ALLOWED_ORIGIN in wrangler.toml to the app's domain (default "*")
npx wrangler deploy
```

Then build the app with `NEXT_PUBLIC_AI_PROXY_URL=https://focusai-ai-proxy.<account>.workers.dev`.
Any other host with `fetch` and Web `Request`/`Response` works too: call `worker.fetch(request, env)`.

## Not in the demo yet

Per-person limits, night batches and caching — a separate task before the 50-person pilot.
