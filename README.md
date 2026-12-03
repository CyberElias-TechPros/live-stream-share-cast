# I'm Live — live-stream-share-cast

Peer-to-peer live streaming on the edge: a Next.js app in front of a single
Cloudflare Worker that owns auth, the database, storage, realtime chat and WebRTC
signalling. Media never touches the server — broadcaster and viewers exchange SDP
through a Durable Object and then stream directly to each other.

```
Next.js (Pages Router)             Cloudflare Worker (Hono)
──────────────                     ─────────────────────────────
pages / components  ── /api/* ──►  REST routes ──► D1   (schema + data)
integrations/api/client ── WS ──►  /api/ws/chat  ──► Durable Object (chat, presence)
services/*                        /api/ws/signal ──► Durable Object (offer/answer/ICE)
                                  R2 (recordings, avatars) · Cron (cleanup, rollups)
                                             ▲
                                             └── media flows peer-to-peer
```

* **Frontend:** React 18, Next.js, TypeScript, Tailwind + shadcn/ui, React Query,
  Recharts.
* **Backend:** Cloudflare Workers (Hono), D1 (SQLite), R2, Durable Objects,
  Cron Triggers — see [`worker/README.md`](./worker/README.md).
* **Docs:** [`docs/IMPLEMENTATION-ROADMAP.md`](./docs/IMPLEMENTATION-ROADMAP.md)
  (source-verified web + Android implementation checklist),
  [`docs/DEPLOYMENT.md`](./docs/DEPLOYMENT.md) (go-live checklist, every
  optional key), [`docs/API.md`](./docs/API.md) (full endpoint list), and
  [`docs/OFFLINE-LAN.md`](./docs/OFFLINE-LAN.md) (fully offline browser and
  Android LAN procedures).

## What's implemented

| Area                | Highlights                                                                                         |
| ------------------- | -------------------------------------------------------------------------------------------------- |
| Accounts            | signup, email verification, login with lockout, refresh rotation, password reset & change, sessions, personal API tokens, data export, account deletion (30-day grace) |
| Channels            | streamer mode, public profiles, follow graph, privacy settings, blocks, avatars                      |
| Broadcasting        | create/start/stop with heartbeats and stale-stream sweep, browser P2P WebRTC via LAN/direct/TURN paths, Android offline LAN rooms, scheduled broadcasts with reminders, stream-key lifecycle (an RTMP/WHIP ingest server is not included) |
| Viewing             | browse + search + categories, live chat with moderation, presence, tips, replays/clips, continue watching |
| Creator tools       | dashboard analytics (watch minutes, unique viewers, followers, tips), VOD library with visibility & clip tools, earnings and donation link, schedule management |
| Moderation          | per-stream chat rules (followers-only, slow mode, word filter, min account age), timeouts/bans, reports, block list, audit trail |
| Admin console       | reports queue, bans, people search, integration readiness (which keys are missing), feature flags, client errors, audit log |
| Notifications       | in-app inbox with preferences, email outbox (Resend/Postmark/SendGrid/MailChannels/webhook), Web Push (VAPID + RFC 8291), unread bell |
| Integrations        | creator webhooks (8 events, HMAC-signed), product analytics, Sentry, captcha, Stripe or custom payment provider |
| Operations          | hourly cron (retention, stale streams, rollups, digest emails), health endpoint reporting pending configuration |

The repository contains both the web/API stack and a full-featured **native
Android application** (`android/`, Kotlin + Jetpack Compose + native WebRTC +
AndroidX Media3 ExoPlayer — zero WebViews). Android supports cloud internet
broadcasting & viewing (hardware video codecs, single-flight token refresh,
Android 14/15 camera/microphone foreground service, GPU H.264 `.mp4` replay
recording & cloud upload, in-app Media3 VOD/60s-clip studio, unified search,
scheduled broadcasts, creator analytics, chat moderation, notifications,
sessions/API tokens/webhooks, and admin controls) as well as **two zero-internet
offline modes**:
1. **Wi-Fi LAN Discovery (`_imlive._tcp.`) + Direct TCP Room**: automatic nearby
   broadcaster discovery, 6-digit PIN verification, zero-ICE P2P media, and
   local LAN chat.
2. **Cross-Platform Offline SDP Bundle (`imlive-offline-webrtc` v1)**: seamless
   offline interoperability between Android phones and browsers using `/offline`
   with zero Worker, STUN, TURN, or internet traffic.

## Running the full stack locally

Two processes: the Worker API on `:8787` and Next.js on `:8080` (Next proxies
`/api`). On platforms that do not proxy WebSocket upgrades, set
`NEXT_PUBLIC_WS_BASE` to the Worker WebSocket origin and allow the frontend
origin on the Worker. The backend still requires its Cloudflare bindings; it has
not been rewritten as Next.js route handlers.

```bash
# ── terminal 1 — API ─────────────────────────────────────────────
cd worker
npm ci
cp .dev.vars.example .dev.vars      # set JWT_SECRET (openssl rand -base64 48)
npm run db:migrate:local            # D1 schema (migrations 0001…0005)
npm run seed                        # optional demo data
npm run dev                         # http://127.0.0.1:8787

# ── terminal 2 — app ─────────────────────────────────────────────
npm ci
cp .env.example .env
npm run dev                         # http://localhost:8080
```

Demo accounts created by `npm run seed` (password `demo1234`):
`aria@demo.live`, `nova@demo.live`, `kai@demo.live`, `viewer@demo.live`.

Useful checks:

```bash
curl -s http://127.0.0.1:8080/api/health | jq      # services + pending keys
node worker/scripts/ws-test.mjs                    # realtime smoke test
curl -X POST http://127.0.0.1:8787/api/admin/cleanup \
     -H 'X-Cleanup-Token: dev-cleanup-token'       # run the cron path by hand
```

## Scripts

| Command                | Where  | What                                            |
| ---------------------- | ------ | ----------------------------------------------- |
| `npm run dev`          | root   | Next.js dev server on `:8080` (proxies `/api`)      |
| `npm run dev:api`      | root   | the Worker API on `:8787`                        |
| `npm run build`        | root   | production Next.js build → `.next/`                   |
| `npm run lint`         | root   | ESLint                                           |
| `npm run db:migrate`   | root   | apply migrations locally                         |
| `npm run seed`         | root   | seed demo data                                   |
| `npm run typecheck`    | root   | type-check the Next.js app                               |
| `npm run verify`       | root   | frontend/Worker typecheck, lint, offline/route/payment contracts, build, and local migration gate |
| `npm run test:api`     | root   | end-to-end REST contract suite (needs a running API; `LSC_TEST_ADMIN_TOKEN` adds the operator checks) |
| `npm run test:realtime`| root   | chat + WebRTC signalling suite                   |
| `npm run test:payments`| root   | payment-state idempotency, concurrency, refund, and failure checks |
| `npm run test:routes`  | root   | static route visibility guard for public/private user journeys |
| `npm run test:deployment` | root | security-header and production Durable Object binding checks |
| `npm run dev`          | worker | `wrangler dev` (D1/R2/DO simulated locally)      |
| `npm run typecheck`    | worker | `tsc --noEmit`                                   |
| `npm run db:migrate`   | worker | apply migrations to the remote D1 database       |
| `npm run deploy`       | worker | `wrangler deploy`                                |

## Deployment

Push to `main` and `.github/workflows/deploy-worker.yml` typechecks, applies D1
migrations and deploys the Worker (needs `CLOUDFLARE_API_TOKEN` +
`CLOUDFLARE_ACCOUNT_ID`). Deploy the Next.js app on a Node.js host or Vercel with `API_TARGET` set to the Worker origin and `NEXT_PUBLIC_WS_BASE` set to its WebSocket origin. The Next.js app proxies HTTP requests; the existing Worker remains responsible for storage, REST endpoints, cron, and WebSockets. Details and the full secrets matrix are in
[`docs/DEPLOYMENT.md`](./docs/DEPLOYMENT.md).

## Repository layout

```
pages/                   Next.js routes and document/app entry points
src/
├── components/          UI (player, creator studio, chat overlay, settings panels…)
├── contexts/            auth + stream providers
├── hooks/               notifications, push, accent theme, analytics
├── integrations/api/    fetch/WebSocket client + DTO → domain mappers
├── lib/                 lanStream (WebRTC engine), offlinePeer, telemetry, ambient audio
├── pages/               Index, Offline, Browse, WatchStream, CreateStream, Profile, Dashboard,
│                        Library, Schedule, Notifications, Moderation, Admin, Settings, auth
└── services/            one module per API area (streams, recordings, moderation, tips…)
worker/
├── migrations/          D1 schema (0001…0005, including one-use WebSocket tickets)
├── src/
│   ├── durable/         ChatRoom, SignalRoom
│   ├── lib/             auth, config, email, push, webhook, payments, analytics, cleanup…
│   └── routes/          auth, users, streams, media, recordings, notifications,
│                        analytics, schedule, moderation, payments, integrations, admin
└── wrangler.jsonc       bindings, cron trigger, vars
android/                 Kotlin + Compose native client starter (API/WebRTC contract shared with web)
docs/                    DEPLOYMENT.md, API.md, IMPLEMENTATION-ROADMAP.md
```
