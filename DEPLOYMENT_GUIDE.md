# Twiggy Genie deployment guide

## Recommendation

Use one Render **Free Web Service** for the Express backend and compiled React SPA. This keeps `/api`, `/health`, `/mcp`, SSE and static frontend traffic same-origin and avoids a second paid or independently configured service. Render officially supports Node.js web services, public HTTPS/TLS, GitHub deployment, dynamic `PORT`, and `0.0.0.0` binding.

This is a zero-budget deployment. GitHub OAuth is connected and the Render Free Web Service exists in Oregon. Its first build exposed an EXDEV cross-filesystem dataset rename, now fixed by destination-side staging. Render Free services spin down after 15 minutes of inactivity, may take about a minute to wake, have ephemeral filesystems, share 750 instance-hours per workspace/month, and are not guaranteed always-on. MongoDB Atlas remains the persistent database; no local filesystem persistence is used.

Official constraints reviewed:

- [Render free services](https://render.com/docs/free)
- [Render web services](https://render.com/docs/web-services)
- [Render outbound IP addresses](https://render.com/docs/outbound-ip-addresses)
- [Render static sites](https://render.com/docs/static-sites)
- [Vercel function duration limits](https://vercel.com/docs/functions/limitations)

Vercel is not selected for the combined service because its Hobby functions have a 300-second maximum duration and the application needs a long-running Express process for authenticated MCP Streamable HTTP and SSE. Fly.io is not selected for the strict zero-budget constraint because its current Free plan is a monthly usage credit that requires a card for the recurring allowance and bills after credit exhaustion.

## Architecture

```text
Public HTTPS Render Web Service
  ├── Express API: /api/* and /health
  ├── Streamable HTTP MCP: /mcp
  ├── SSE chat and order tracking
  └── React/Vite static SPA with same-origin /api calls
       ├── MongoDB Atlas over TLS
       └── Google Gemini free-tier API over HTTPS
```

The exact eight MCP tools remain unchanged. Production refuses `PERSISTENCE=memory` and refuses `LLM_PROVIDER=mock` when `NODE_ENV=production`.

## Commands

Render configuration is in `render.yaml`:

```text
npm ci --include=dev && npm run dataset:setup && npm run build
npm start
```

The public-release path intentionally excludes the supplied dataset. `npm run dataset:setup` downloads the organizer archive, verifies its pinned SHA-256, rejects unsafe ZIP paths, extracts into `DATASET_DIR`, and validates 120 restaurants, 3,000 dishes, 40 intents, unique IDs and restaurant references. A valid existing dataset is never overwritten. Override `DATASET_URL`, `DATASET_SHA256`, or `DATASET_DIR` only when the replacement archive has been independently approved and validated.

To prepare a new publication workspace without the local dataset or evaluation artifacts, run `npm run publication:prepare -- <empty-directory>`. The script copies only tracked source/documentation/configuration files and creates `PUBLICATION_DATASET_POLICY.md`; it never rewrites this repository's history.

Local production rehearsal:

```text
npm run build
# Load private production variables into the process without printing them.
npm start
```

The server binds to `0.0.0.0` and uses the platform-provided `PORT`. The built SPA is served from `apps/web/dist`; API, health and MCP paths are excluded from SPA fallback.

Node is pinned to `22.12.0` in `package.json` and `.node-version`, matching the verified local environment.

## Required environment variables

Set these in the hosting provider's secret manager; never commit values:

```text
NODE_ENV=production
PORT                  # injected by Render; do not hardcode
PERSISTENCE=mongodb
MONGODB_URI
MONGODB_DB_NAME=twiggy_genie
JWT_SECRET
LLM_PROVIDER=gemini
LLM_BASE_URL=https://generativelanguage.googleapis.com/v1beta
LLM_MODEL
LLM_API_KEY
CORS_ORIGINS          # optional for same-origin; set the exact public origin if cross-origin access is needed
CHAT_RATE_LIMIT_PER_MINUTE=30
TRAVEL_SPEED_KMH=25
```

## Atlas access

Render Free services use shared regional outbound IP ranges; they do not provide a single stable free egress IP. Obtain the service's regional outbound CIDRs in Render and add only those ranges to Atlas Network Access if the owner accepts the broader allowlist. Render dedicated outbound IPs require a paid Pro workspace and are outside the INR 0 constraint. Never use `0.0.0.0/0` without explicit owner approval and documented risk acceptance. Preserve Atlas TLS and least-privilege database credentials.

## GitHub publication steps

1. Public repository: `https://github.com/MHKRathod/twiggy-genie`, branch `main`.
2. The supplied dataset is not committed. Render downloads it during the build using `scripts/setup-dataset.mjs`; the owner has authorized hosted use subject to organizer terms.
3. Link the repository to Render and select the Free Web Service defined by `render.yaml`.
4. Enter the requested private values directly in Render; never paste secrets into GitHub files or chat.
5. Obtain Render regional outbound CIDRs and add only those approved ranges to Atlas Network Access.

No GitHub remote, repository publication or deployment is performed by this phase.

## Deployment smoke checklist

1. Confirm Render build and start logs contain no secrets.
2. `GET /health` returns HTTP 200, `persistence: mongodb`, 120 restaurants and 3,000 dishes.
3. `POST /api/eval/token` returns exactly `{ "token": "..." }` and creates a fresh isolated user.
4. Authenticated MCP initialization and `tools/list` succeed over public HTTPS.
5. Exactly eight mandatory tools are discovered.
6. Authenticated real Gemini chat invokes `search_restaurants` and respects profile constraints.
7. SSE chat and order tracking remain connected through the platform proxy.
8. Verify logs contain no API keys, MongoDB URIs, JWTs or bearer tokens.

## Rollback

Use Render's dashboard rollback to the last known-good deploy. Do not alter Atlas data or disable TLS during rollback. If a deployment cannot reach MongoDB, stop the service and inspect outbound CIDRs, Atlas Network Access, cluster health and environment variable presence before retrying.

## Known free-tier limitations

- Cold starts after 15 minutes idle can delay the first evaluator request.
- Free instances may restart and have ephemeral local filesystems.
- Shared outbound IP ranges require an Atlas CIDR allowlist decision.
- One free web service is a single-instance deployment; no free high-availability guarantee.
- Gemini free-tier quota remains account-specific and must be monitored by the owner.

## Phase 7.2.1 deployment checkpoint

The public Render service is `https://twiggy-genie-j7xc.onrender.com` in Oregon on the Free instance. Destination-side dataset staging resolved the original `EXDEV` failure. The follow-up build issue caused by `NODE_ENV=production` omitting development type dependencies was resolved by using `npm ci --include=dev`; Render confirmed dataset installation and production build on public commit `afe1a23`.

The current startup blocker is external Atlas access. Render logs show `ReplicaSetNoPrimary` and TLS `ERR_SSL_TLSV1_ALERT_INTERNAL_ERROR` for the Atlas hosts, followed by process exit before a port was opened. Obtain the exact shared Oregon outbound CIDRs from Render and add only those approved ranges to Atlas Network Access. Do not disable TLS, use `0.0.0.0/0`, or alter credentials. After approval, restart/allow auto-deploy and run the smoke checklist above.

## Phase 7.2.2 acceptance result

## Phase 8 deployment note

The local Phase 8 build is ready for dataset-excluded publication. It adds no new service or paid dependency. Set optional `ORDER_LIFECYCLE_INTERVAL_MS` only when a different demonstration interval is required; the default is 10 seconds. The existing Render Free service, MongoDB Atlas TLS configuration, Gemini provider and eight-tool MCP endpoint remain unchanged. Run focused public health, MCP discovery, real Gemini cart mutation and lifecycle/SSE checks after auto-deploy; do not rerun the full evaluation.

Focused public acceptance completed on `f08e6a9`: frontend HTTP 200, MongoDB health HTTP 200 with 120/3,000 records, exact evaluator token/profile, eight MCP tools, real Gemini search/add/set-quantity, complete lifecycle through `DELIVERED`, and no credential leakage. Total cost remains INR 0.

Atlas Network Access now includes the approved Render Oregon ranges `74.220.48.0/24` and `74.220.56.0/24`. The service is live at `https://twiggy-genie-j7xc.onrender.com` on public commit `ebdb824`.

Verified publicly: frontend HTTP 200; `/health` HTTP 200 with MongoDB and 120/3,000 dataset counts; signup/login/profile; exact eval-token response and fresh-user isolation; official SDK MCP initialization with exactly eight tools; unauthorized MCP rejection; Jain/allergen/budget enforcement; preview and explicit confirmation; tracking, cancellation, cross-user isolation and order SSE; and a controlled four-turn real Gemini flow through search, cart, preview and placement. No secrets or mock fallback were observed.

The public deployment uncovered and fixed one production-only defect: MCP `add_to_cart` returned before awaiting Mongo cart persistence, allowing checkout’s atomic Mongo validation to see a stale cart. The fix is in `ebdb824` and covered by the MCP persistence regression test.
