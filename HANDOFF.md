# Project Handoff

**Last updated:** 2026-12-25 00:58 +05:30
**Current phase:** Phase 4.1 free Gemini integration; real-provider smoke passed, 40-intent evaluation pending.

## Completed functionality

- Deterministic Commerce API, Mongo persistence/transactions, authenticated official-SDK MCP endpoint, exact eight tools, safety policy, auth, cart, preview, approval, placement, tracking and cancellation.
- `GenieAgent` with provider abstraction, deterministic offline provider, optional OpenAI-compatible provider, bounded planning, truthful tool failures, and real authenticated MCP-client calls.
- Authenticated `POST /api/chat` SSE endpoint with conversation IDs, tool-start/result events, assistant messages, errors, and done events.
- React signup/login and chat UI with readable tool activity and explicit confirmation action.
- Native Gemini REST function-calling provider, bounded retries, rate-limit handling, token usage events, redacted/bounded context, and fail-closed real-provider configuration.
- Real Gemini smoke path: search → add to cart → preview → explicit placement through the authenticated MCP client, with four usage events.
- `PENDING_TASKS.md` is the authoritative unresolved-work tracker.

## Verified by actual testing

- `npm run typecheck` passed.
- `npm run lint` passed.
- `npm run format:check` passed.
- `npm test -- --reporter=verbose`: 3 files, 10 tests passed. Genie tests verified real HTTP search → add → preview → explicit placement through the MCP SDK client and cross-user conversation isolation.
- `npm run build`: backend TypeScript and frontend Vite production builds passed.
- Existing Atlas and MCP Inspector evidence remains valid: 19 Atlas assertions, zero duplicate orders, eight-tool discovery, authenticated `view_cart` invocation.
- No real LLM execution was claimed; deterministic provider tests are clearly separate from real-model evidence.

## Files created or modified this milestone

- Created `apps/server/src/genie.ts`, `tests/genie.test.ts`, and `PENDING_TASKS.md`.
- Modified `apps/server/src/app.ts`, `apps/server/src/store.ts`, `apps/server/src/types.ts`, `apps/web/src/main.tsx`, `apps/web/src/styles.css`, `.env.example`, `README.md`, `ARCHITECTURE.md`, `DECISIONS.md`, `REQUIREMENTS_MATRIX.md`, `WALKTHROUGH_GUIDE.md`, `CHANGELOG.md`, `PROGRESS.md`, and this file.

## Architecture decisions

- Genie is an orchestrator, not an authority. It calls the existing authenticated MCP tools; backend results own prices, safety, availability, ETA, and order state.
- `LLM_PROVIDER=mock` is the deterministic default when no API key is configured. `openai-compatible` uses environment-only `LLM_API_KEY`, `LLM_MODEL`, and optional `LLM_BASE_URL`.
- Conversation state is keyed by user ID plus conversation ID. Cross-user access returns `CONVERSATION_NOT_FOUND`.
- Chat uses SSE. Tool traces expose only safe operation names/results, never hidden reasoning, tokens, or secrets.
- High-value MCP checkout remains two-stage: `place_order stage=approve`, then a separate explicit user confirmation and `stage=commit` with the server nonce.

## Commands and results

- `npm run typecheck` — passed.
- `npm run lint` — passed.
- `npm run format:check` — passed.
- `npm test -- --reporter=verbose` — 10/10 passed.
- `npm run build` — passed for backend and frontend.
- Atlas/MCP Inspector verification from Phase 3.2 remains recorded in `AUDIT_REPORT.md`.

## Errors and resolutions

- Frontend used `Array.findLastIndex`, incompatible with the configured ES2020 library; replaced with an ES2020-compatible reverse loop.
- The sandbox required approved host execution for Vitest/Vite/esbuild subprocesses; rerun passed.
- No provider credential was available; implementation continued with deterministic tests and did not claim real-model execution.

## Known limitations and blockers

- Real provider API key/model and 40-intent real-agent evaluation are pending.
- Six actual dataset prompt-injection records have not yet been executed through a real agent; deterministic catalogue-as-data protection remains in place.
- Full adversarial security matrix, preference memory, rich cart modification language, live tracking stream, premium frontend, public deployment, public health/MCP smoke, and submission checklist remain pending.
- Conversation persistence is currently process-local; Mongo persistence for conversation histories is not implemented.

## Requirement coverage

| Group | Status |
|---|---|
| M1 | Implemented and tested locally |
| M2 | Implemented and Atlas-verified by 19 assertions |
| M3 | Implemented; SDK client and MCP Inspector verified |
| M4 | Local Genie vertical slice implemented; real-provider breadth pending |
| M5 | Shared REST/MCP safety implemented; full adversarial and six-injection matrix pending |
| M6 | No 40-intent real-agent run yet |
| G1 | Local SSE chat and readable tool trace implemented; public/browser smoke pending |
| G2 | Preference memory pending |
| G3 | REST tracking exists; live tracking stream pending |

## Git and deployment

## Phase 4.1 implementation evidence

- Selected `gemini-3.5-flash-lite` for the free-tier path using official Gemini model, function-calling, pricing, and rate-limit documentation. Exact free quotas remain account-specific and unverified.
- Implemented native Gemini `generateContent` function calling for the eight mandatory tools, while Genie continues to execute tools only through the authenticated official MCP client.
- Local quality gate passed: typecheck, lint, format check, 11 Vitest tests, production build, and `git diff --check`.
- Real Gemini execution is verified for the smoke path. Model discovery returned 50 `generateContent` models, and the smoke passed with `gemini-3.5-flash-lite`; exact free quota remains account-specific and was not measured by the discovery endpoint. The 40-intent evaluation remains gated on quota observation and evaluator readiness.
- No deployment, publication, paid resource, or secret exposure occurred.

- Git: local `master`; latest committed checkpoint is `c49974e Prepare free Gemini provider integration`. `.env` is ignored; only the pre-existing `.vscode/settings.json` and this post-commit hash refresh are visible as working-tree changes.
- Deployment: not deployed; no public URL; no publication or paid resource created.

## External dependencies and blockers

The owner must privately paste the Gemini API key into the `LLM_API_KEY=PASTE_GEMINI_API_KEY_HERE` line of the ignored `.env` file. Hosting/GitHub publication approval and public deployment credentials are required for the final release. Credentials must remain only in ignored `.env`.

## Recommended next task

Record the observed free quota in AI Studio, then add the 40-intent evaluator and six-record injection harness. Do not deploy until those local gates pass.
