# Deployment Feasibility and Live Verification

## Recommended topology

- Frontend: static React/Vite build on a public HTTPS static host.
- Backend + MCP: one Node/Express service exposing `/api/*`, `/mcp`, and `/health`; choose a host that supports long-lived/streaming HTTP and public bearer-authenticated requests.
- Database: MongoDB Atlas shared/free or low-cost tier with indexes and transaction support validated before launch.
- LLM: configurable provider selected after pricing, structured tool-call, streaming, latency, and regional availability checks.

This keeps the commerce core and MCP endpoint together, avoids duplicated logic, and makes the public evaluator path straightforward. Serverless is acceptable only if Streamable HTTP and request-duration behavior are verified; otherwise use a small always-on service.

## Recommended services and cost envelope

Recommended first deployment: Vercel for the static Vite frontend, Render for the Node/Express API plus `/mcp`, and MongoDB Atlas Free or Flex for persistence. This is a recommendation, not a created deployment. Official pricing pages currently describe Vercel Hobby as usage-capped, Render as offering free compute with limits, and MongoDB Atlas as offering a free-forever tier; limits and eligibility must be rechecked at deployment time. LLM cost is usage-based and provider/model dependent.

Planning estimate, explicitly **unverified**: USD 0/month for eligible hobby/free frontend, backend, and Atlas tiers, plus LLM token usage; budget USD 10–30/month as a contingency if free hosting sleeps, lacks streaming reliability, or the Atlas tier cannot meet transaction/connection needs. A paid custom domain, higher compute, bandwidth, database storage, and model usage are additional. Do not treat this estimate as a quote.

## Required environment variables

`MONGODB_URI`, `JWT_SECRET`, `MCP_AUTH_SECRET` or signing key, `LLM_API_KEY`, `LLM_MODEL`, `PUBLIC_APP_URL`, `CORS_ORIGINS`, `EVAL_RATE_LIMIT_SECRET`/configuration, and non-secret runtime settings. Provide placeholders only in `.env.example`.

## Health and rollback

- `/health` checks process and database readiness without leaking secrets.
- Smoke test signup/login, eval token, restaurant search, MCP initialize/discovery, menu lookup, preview, confirmation, place, track, and cancel.
- Verify evaluator token isolation with two independent tokens.
- Capture deployment version and retain the previous known-good build for rollback.
- Roll back on failed health, authentication, confirmation, safety, or MCP interoperability checks; rerun smoke tests after recovery.

## Practical risks

Cold starts can affect LLM/MCP latency; streaming support varies; Atlas connectivity and transactions must be tested from the chosen backend; public HTTPS and CORS must be configured early. No paid resource, repository publication, or deployment is authorized in Phase 1.

## Owner inputs required

Hosting account, MongoDB Atlas project/connection string, LLM provider/API key and budget, public domain (optional), GitHub account/repository approval, and final deployment approval.

