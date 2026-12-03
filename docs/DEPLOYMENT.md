# Deployment

The repository ships the verified web/API foundation plus an Android native
starter slice. A launch still requires creating the Cloudflare resources,
configuring exact production origins/secrets, validating providers, and passing
real browser/WebRTC/device/accessibility/load/store gates. Optional integrations
are reported by `GET /api/health` (`pendingConfiguration`) and the admin
console's **Integrations** tab, but a missing key is not proof that the provider
or media path has been tested.

---

## 1. Backend — Cloudflare Worker

```bash
cd worker
npm ci
npx wrangler login                       # or export CLOUDFLARE_API_TOKEN + CLOUDFLARE_ACCOUNT_ID
```

### 1.1 Resources

```bash
# Database
npx wrangler d1 create live-stream-db            # paste database_id into wrangler.jsonc

# Object storage (recordings + avatars)
npx wrangler r2 bucket create lsc-recordings
npx wrangler r2 bucket create lsc-avatars

# No separate rate-limit service is required. The RATE_LIMITER Durable Object
# namespace is bound in wrangler.jsonc and provisioned by its v2 migration.
# Optional CACHE KV is only a development fallback; production fails closed
# rather than silently using per-isolate counters when the DO is unavailable.
```

Durable Objects (`ChatRoom`, `SignalRoom`, `RateLimitRoom`) need no manual
provisioning — the `bindings` and `migrations` blocks in `wrangler.jsonc` create
them on first deploy. Verify `/api/health` reports all three namespaces healthy.

### 1.2 Database schema

```bash
npx wrangler d1 migrations apply live-stream-db --local    # dev
npx wrangler d1 migrations apply live-stream-db --remote   # production
```

Migrations `0001`…`0005` are ordered and idempotent; `0005` adds one-use,
stream-scoped WebSocket tickets so reusable bearer tokens do not appear in
upgrade URLs. The GitHub workflow applies them automatically before every
production deploy.

### 1.3 Required secrets

```bash
openssl rand -base64 48 | npx wrangler secret put JWT_SECRET
openssl rand -base64 32 | npx wrangler secret put CLEANUP_TOKEN
```

| Secret          | Why                                                        |
| --------------- | ---------------------------------------------------------- |
| `JWT_SECRET`    | Signs access tokens and hashes viewer fingerprints.       |
| `CLEANUP_TOKEN` | Authenticates `POST /api/admin/cleanup` (manual cron run). |

### 1.4 Optional integrations

Add only the groups you want; each is independently reported as configured or
missing by `/api/health`.

| Integration          | Variables                                                                    | What it unlocks                                                    |
| -------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Transactional email  | `EMAIL_PROVIDER`, `EMAIL_FROM`, plus one provider key (`RESEND_API_KEY`, `POSTMARK_SERVER_TOKEN`, `SENDGRID_API_KEY`, `MAILCHANNELS_API_KEY`, `EMAIL_WEBHOOK_URL`) | verification, password reset, moderation notices, follower fan-out |
| TURN relay           | `TURN_PROVIDER=cloudflare` + `TURN_KEY_ID`/`TURN_KEY_API_TOKEN`, or `TURN_PROVIDER=static` + `TURN_STATIC_USERNAME`/`TURN_STATIC_PASSWORD`, `TURN_URLS` | WebRTC for viewers behind symmetric NAT / mobile networks (10–20 % of sessions without it) |
| Captcha              | `CAPTCHA_PROVIDER=turnstile` + `TURNSTILE_SITE_KEY`/`TURNSTILE_SECRET_KEY` (or `hcaptcha` + `HCAPTCHA_SITE_KEY`/`HCAPTCHA_SECRET_KEY`) | bot protection on signup and password reset — the widget appears automatically once the keys are set; until then the check is skipped |
| Payments (tips)      | `FEATURE_TIPS=true`, `PAYMENT_PROVIDER=stripe` + `STRIPE_SECRET_KEY` + `STRIPE_WEBHOOK_SECRET` (or `PAYMENT_PROVIDER=webhook` + `PAYMENT_WEBHOOK_URL` + dedicated `PAYMENT_WEBHOOK_TOKEN`) | in-app tips with Stripe Checkout / a custom provider               |

For the generic provider callback, generate a separate high-entropy
`PAYMENT_WEBHOOK_TOKEN` and send it as `Authorization: Bearer <token>` (or
`X-Payment-Token`). Do not reuse `CLEANUP_TOKEN` or `STRIPE_WEBHOOK_SECRET`.
| Web Push             | `FEATURE_PUSH=true`, `PUSH_VAPID_PUBLIC_KEY`, `PUSH_VAPID_PRIVATE_KEY`, `PUSH_SUBJECT` (`npx web-push generate-vapid-keys`) | browser notifications when a followed channel goes live            |
| Product analytics    | `ANALYTICS_PROVIDER`, `ANALYTICS_SITE_ID`, `ANALYTICS_SCRIPT_URL`            | third-party page analytics (first-party analytics work regardless) |
| Error tracking       | `SENTRY_DSN`, `ERROR_REPORT_SAMPLE_RATE`                                     | server + client error forwarding                                   |
| Brand / legal        | `APP_NAME`, `APP_URL`, `SUPPORT_EMAIL`, `SOCIAL_*`, `TERMS_VERSION`, `PRIVACY_VERSION`, `LEGAL_ENTITY`, `LEGAL_JURISDICTION` | copy across the SPA, emails and receipts                           |
| Feature toggles      | `FEATURE_*` (see `worker/.dev.vars.example`)                                 | switch whole surfaces off without a redeploy                       |

Secrets (tokens/keys) via `wrangler secret put`; non-secret values can live in
the `vars` block of `wrangler.jsonc`. Anything set in the database
`feature_flags` table (admin console → Flags) overrides the env defaults.

> **Without an email provider** the app still works: verification and password
> reset links are written to the D1 outbox and logged, and (outside production)
> returned in the API response as `devToken`/`resetUrl`. Add a provider later and
> the backlog flushes on the next cron tick.

### 1.5 Webhook delivery (creators)

Creators add their own endpoints from **Settings → Integrations** (or
`POST /api/integrations/webhooks`). Events: `stream.live`, `stream.ended`,
`stream.scheduled`, `recording.ready`, `user.followed`, `chat.message`,
`tip.received`, `moderation.report`. Requests carry
`X-LSC-Signature: sha256=<hmac(secret, "<timestamp>.<raw body>")>`.

### 1.6 Production configuration and deploy

Production must use the named `production` environment and exact HTTPS values;
never deploy the local development origins from the base config:

```bash
export ENVIRONMENT=production
export ALLOWED_ORIGINS=https://your-web-origin.example
export APP_URL=https://your-web-origin.example
export JWT_SECRET="$(openssl rand -base64 48)"
export CLEANUP_TOKEN="$(openssl rand -base64 32)"
(cd worker && npm run validate:production)

cd worker
npx wrangler d1 migrations apply live-stream-db --remote --env production
npx wrangler deploy --env production \
  --var "ALLOWED_ORIGINS:${ALLOWED_ORIGINS}" \
  --var "APP_URL:${APP_URL}"
```

Store JWT/Cleanup values with `wrangler secret put ... --env production` rather
than in the repository or command history. The GitHub workflow performs the
same validation and expects repository secrets `JWT_SECRET`, `CLEANUP_TOKEN`,
`ALLOWED_ORIGINS`, `APP_URL`, and `WORKER_URL` in addition to
`CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. It fails health verification
if `configurationIssues` is non-empty.

---

## 2. Next.js application

The Next.js Pages Router serves the web UI and proxies HTTP `/api/*` requests
with a server-side rewrite. The Cloudflare Worker remains the backend: D1, R2,
Durable Objects, WebSocket upgrades and scheduled cleanup still run there.
This is not a standalone Next.js replacement for those Cloudflare services.

```bash
npm ci
cp .env.example .env.local
# Set API_TARGET to the deployed Worker origin (no /api suffix).
# Set NEXT_PUBLIC_WS_BASE to its wss:// origin (no /api suffix).
npm run build
npm start
```

Deploy to a Node.js host or Vercel using the Next.js framework. Configure both
variables in the hosting environment before building. Vercel does not host
WebSocket servers; clients connect directly to the Worker for chat/signalling.
Include the frontend origin in the Worker's `ALLOWED_ORIGINS` and set `APP_URL`
to the public frontend origin. Optionally use `NEXT_PUBLIC_API_BASE` for direct
browser-to-Worker HTTP calls, with CORS configured. Public variables are embedded
at build time; rebuild after changing them. The Worker and its secrets must be
configured separately as described above.

---

## 3. Post-deploy checklist

```bash
curl -s https://<worker-host>/api/health | jq
```

* `status: "ok"`, `database/r2/durableObjects: "ok"`
* `pendingConfiguration` lists exactly the integrations you have not added yet
* `curl -X POST https://<worker-host>/api/admin/cleanup -H "X-Cleanup-Token: …"`
  returns a `report` (also runs hourly via the cron trigger)
* Sign up, verify, go live from two browsers — chat and video should flow with
  media peer-to-peer (check `chrome://webrtc-internals` if the connection
  fails, and add TURN if it does)

Both suites run against a live API — local or deployed — and exit non-zero as
soon as any assertion fails, so they can gate a release:

```bash
npm --prefix worker run dev             # or point the suites at the deployed worker
npm run test:api                        # 109 REST/privacy checks across every journey
LSC_TEST_ADMIN_TOKEN=<operator jwt> npm run test:api   # + the operator console
npm run test:realtime                   # 13 realtime checks: chat + signalling
npm run test:api -- https://<worker-host>      # same suite against production
npm run typecheck                       # Next.js app
npm --prefix worker run typecheck       # worker

---

## 4. Operations

| Task                     | How                                                                       |
| ------------------------ | ------------------------------------------------------------------------- |
| Rotate the JWT secret    | `wrangler secret put JWT_SECRET` — every session is invalidated immediately |
| Inspect the audit trail  | Admin console → Audit, or `GET /api/admin/audit`                          |
| Resolve reports          | Admin console → Moderation                                                |
| Ban / unban an account   | Admin console → People                                                    |
| Toggle a feature         | Admin console → Flags (DB-level, survives redeploys)                      |
| Flush a stuck email queue| Admin console → Integrations → *Flush outbox*, or `POST /api/admin/email/flush` |
| Purge expired recordings | automatic hourly; manual via `POST /api/admin/cleanup`                    |
| Read client errors       | Admin console → Moderation → *Client errors*                              |

Backups: D1 supports Time Travel (`npx wrangler d1 time-travel restore`) and R2
objects can be replicated with a bucket rule; recordings expire on their own
per `RECORDING_RETENTION_HOURS` (or the creator's preference).
