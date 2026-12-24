# Project Handoff

**Last updated:** 2026-12-25 02:18 +05:30
**Current phase:** Phase 6 evaluation and agent hardening; local conditional pass. Phase 7 not started.

## Completed functionality

- Deterministic Commerce API, Mongo persistence/transactions, authenticated official-SDK MCP endpoint, exact eight tools, safety policy, auth, cart, preview, approval, placement, tracking and cancellation.
- Genie provider abstraction, deterministic provider, native Gemini function calling, bounded retries, token usage events, redacted context, and real MCP-client tool execution.
- Responsive React workspace: signup/login, profile/allergens/budget/address, Genie chat/SSE tool trace, discovery cards from the supplied dataset, cart quantity/removal, exact preview, explicit placement, order history, cancellation, tracking timeline, and mobile layout.
- Mongo conversation persistence hooks, profile-safe recommendations from order history, owner-scoped order history, and authenticated order lifecycle SSE.

## Verified by actual testing

- `npm run typecheck`, `npm run lint`, `npm run format:check`, and `npm run build` passed.
- `npm test -- --reporter=verbose`: **4 files, 13 tests passed**. New tests cover recommendation allergen isolation and owner-only order SSE.
- Real Gemini model discovery found 50 `generateContent` models; the real smoke passed search → cart → preview → explicit placement with four usage events.
- Browser verification in deterministic mode passed signup, discovery, real dataset cards, cart add/quantity/budget error handling, exact preview, placement, order history, tracking SSE, mobile width 390px with no horizontal overflow, and clean reload console behavior.
- Separate real-provider browser smoke passed with a fresh signup and Gemini-backed search; the deterministic 40-intent run and controlled real pilot are recorded separately.
- Prior Atlas evidence remains valid: 19 assertions, zero duplicate orders, MCP Inspector discovery/invocation.
- After the owner corrected the Atlas IP Access List, real connectivity succeeded. `npm run atlas:verify` passed **19/19 assertions** with zero duplicate orders.
- Conversation persistence was verified across a backend restart: the same conversation ID was rehydrated and a post-restart Gemini-backed follow-up successfully added the first dish to the Mongo-backed cart.
- Browser runtime is available at `http://localhost:5173/`; backend is listening at `http://localhost:3000/` in `mongodb` mode. Both are real-provider processes; no mock fallback was enabled.
- Query-aware search, six-record injection harness, 40-intent deterministic evaluator, and focused adversarial security matrix are implemented.

## Atlas verification status

- The pre-repair outage was caused by the owner machine’s changed public IP missing from Atlas Network Access; the TLS/primary-selection errors stopped after the current IP became ACTIVE.
- Current real-mode startup succeeds, `/health` returns HTTP 200, and `npm run atlas:verify` passes 19/19 assertions with zero duplicate orders.
- Vite’s `/api` proxy correctly targets `http://localhost:3000`; both local servers are currently listening. No mock fallback was enabled.

## Files created or modified

- Modified `apps/web/src/main.tsx`, `apps/web/src/styles.css`, `apps/web/vite.config.ts`.
- Modified `apps/server/src/app.ts`, `apps/server/src/store.ts`, `apps/server/src/mongo-persistence.ts`.
- Added `tests/product-experience.test.ts`.
- Updated `README.md`, `ARCHITECTURE.md`, `DECISIONS.md`, `REQUIREMENTS_MATRIX.md`, `WALKTHROUGH_GUIDE.md`, `CHANGELOG.md`, `PROGRESS.md`, `PENDING_TASKS.md`, and this file.

## Important architecture decisions

- Genie remains an orchestrator; MCP/backend owns identity, prices, safety, confirmation, and order state.
- Recommendations use persisted order history only to rank safe dishes; current profile diet/allergens always win.
- Conversations persist to Mongo when Mongo mode is active; memory mode is process-local for deterministic tests.
- Tracking uses owner-authenticated SSE polling of authoritative lifecycle state. No GPS or fabricated driver location is shown.
- Mongo lifecycle cancellation and status transitions use conditional atomic updates so concurrent requests cannot overwrite a successful cancellation.
- Chat SSE currently emits complete assistant messages, not token deltas; tool progress remains visible.

## Commands executed and results

- `npm run typecheck` — passed.
- `npm run lint` — passed.
- `npm run format:check` — passed.
- `npm test -- --reporter=verbose` — 13/13 passed.
- `npm run build` — passed for backend and frontend.
- `npm run atlas:verify` — **19/19 passed**, zero duplicate orders, after the owner added the current IP to Atlas Network Access. The verification harness was corrected to cancel through the winning checkout instance.
- Real backend restart check — same conversation ID survived restart; follow-up returned HTTP 200 and updated the Mongo-backed cart.
- Runtime health — `GET http://localhost:3000/health` returned HTTP 200 with Mongo persistence and 120 restaurants/3,000 dishes.
- Browser Gemini smoke — authenticated request returned a real restaurant-search response; post-restart follow-up returned a real cart mutation response.
- `npm run typecheck`, `npm run lint`, `npm run format:check`, and `npm run build` — passed after the lifecycle fix.
- Browser automation — desktop/mobile product journeys passed; no console errors on clean reload.
- `npx vitest run tests/search-relevance.test.ts tests/security-adversarial.test.ts` — **15/15 passed**.
- `npx tsx scripts/evaluate.ts --mode=deterministic` — **40 executed, 39 passed, 1 failed, 0 blocked**; failure is truthful no-Pune-Biryani data availability.
- `npx tsx scripts/injection-evaluation.ts` — **6/6 passed** for R023/R041/R058/R096/R111/R118.
- Real Gemini pilot — initial **2/3**, targeted generic-query correction rerun **1/1 passed**; provider-reported token evidence saved in `evaluation-results/`.

## Known bugs and limitations

- Natural-language cart language is still narrower than the full requested remove/replace/cheaper vocabulary; direct UI quantity/removal works safely through REST.
- Preference memory is intentionally lightweight: order-history cuisine ranking, not a full personalization model.
- Tracking SSE reflects current state and does not replay missed historical events; progression remains driven by the existing order simulator/status API.
- Public deployment and public smoke remain pending. Focused adversarial, six-record injection, and deterministic 40-intent evaluation evidence is now present.
- Broad real-Gemini evaluation of 25+ intents remains quota-gated; account-specific free quota is not exposed by the API.

## Requirement coverage

| Group | Status                                                                 |
| ----- | ---------------------------------------------------------------------- |
| M1–M3 | Implemented; prior Atlas/MCP evidence retained                         |
| M4    | Relevance regression and deterministic 40-intent path verified; broad real evaluation quota-gated |
| M5    | Focused adversarial suite 9/9 and six injection records 6/6 passed      |
| M6    | Deterministic 40/40 executed (39 pass); 25+ real intents quota-gated   |
| G1    | Browser-verified responsive chat, SSE, and readable tool trace         |
| G2    | Profile-safe order-history recommendations implemented locally         |
| G3    | Owner-isolated order SSE and accessible lifecycle timeline implemented |

## Git and deployment

- Git: local `master`; latest committed checkpoint is `e49fd87 Record Phase 5 browser evidence`. Phase 6 source/tests/docs/results are uncommitted; `.env` remains ignored and the pre-existing `.vscode/settings.json` is unrelated.
- Deployment: not deployed; no public URL, publication, or paid resource created.

## External dependencies and blockers

- Atlas IP allowlist mismatch was the likely root cause of the earlier startup failure and is resolved by the owner. TLS remains enabled.
- Gemini account-specific quota observation, hosting approval, and deployment credentials remain external dependencies. No secrets belong in this file.

## Recommended next task

Obtain the owner’s current Gemini AI Studio free-quota limit/reset evidence, then run controlled 25+ real intents if quota permits; otherwise preserve the pilot evidence and proceed to deployment planning only after owner approval.
