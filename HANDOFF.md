# Project Handoff

**Last updated:** 2026-12-25 01:20 +05:30
**Current phase:** Phase 5 premium frontend; local product experience pass. Targeted Atlas re-verification is blocked by external TLS/primary-selection errors.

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
- Separate real-provider browser smoke passed with a fresh signup and one Gemini-backed Jain search response; no 40-intent run was made.
- Prior Atlas evidence remains valid: 19 assertions, zero duplicate orders, MCP Inspector discovery/invocation.

## Atlas verification status

- `npm run atlas:verify` was run twice after the conversation persistence change.
- Both attempts failed before assertions with TLS `internal error` and `ReplicaSetNoPrimary` across all three Atlas hosts. This is recorded as blocked, not passed; no safety weakening or secret exposure was used.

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
- Chat SSE currently emits complete assistant messages, not token deltas; tool progress remains visible.

## Commands executed and results

- `npm run typecheck` — passed.
- `npm run lint` — passed.
- `npm run format:check` — passed.
- `npm test -- --reporter=verbose` — 13/13 passed.
- `npm run build` — passed for backend and frontend.
- `npm run atlas:verify` — blocked twice by external TLS/primary selection errors.
- Browser automation — desktop/mobile product journeys passed; no console errors on clean reload.

## Known bugs and limitations

- Natural-language cart language is still narrower than the full requested remove/replace/cheaper vocabulary; direct UI quantity/removal works safely through REST.
- Preference memory is intentionally lightweight: order-history cuisine ranking, not a full personalization model.
- Tracking SSE reflects current state and does not replay missed historical events; progression remains driven by the existing order simulator/status API.
- Full adversarial matrix, six prompt-injection agent harness, 40-intent evaluation, public deployment, and public smoke remain pending.

## Requirement coverage

| Group | Status                                                                 |
| ----- | ---------------------------------------------------------------------- |
| M1–M3 | Implemented; prior Atlas/MCP evidence retained                         |
| M4    | Real Gemini smoke passed; broad intent evaluation pending              |
| M5    | Shared safety implemented; full adversarial matrix pending             |
| M6    | 40-intent evaluation not run                                           |
| G1    | Browser-verified responsive chat, SSE, and readable tool trace         |
| G2    | Profile-safe order-history recommendations implemented locally         |
| G3    | Owner-isolated order SSE and accessible lifecycle timeline implemented |

## Git and deployment

- Git: local `master`; latest committed checkpoint is `61c6e1a Build premium product experience`. `.env` is ignored; only the pre-existing `.vscode/settings.json` and this handoff hash refresh are visible as working-tree changes.
- Deployment: not deployed; no public URL, publication, or paid resource created.

## External dependencies and blockers

- Atlas connectivity/TLS must recover before the new conversation persistence path can receive real database verification.
- Gemini quota observation, evaluation runner, hosting approval, and deployment credentials remain external dependencies. No secrets belong in this file.

## Recommended next task

Restore Atlas connectivity and rerun the affected verification, then implement the 40-intent evaluator and six-record injection harness before deployment/public smoke.
