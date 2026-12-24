# Project Handoff

**Last updated:** 2026-12-24 23:52 +05:30
**Current phase:** Phase 3.2 real Atlas backend gate complete; stop before Genie/Phase 4.

## Completed functionality

- TypeScript monorepo with deterministic Commerce API, JWT/bcrypt authentication, eval-token isolation, dataset loader, carts, previews, high-value approval, order lifecycle/cancellation, React/Vite shell, and authenticated official-SDK MCP endpoint.
- Exact eight MCP tools: `search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, `cancel_order`.
- Audit fix: removed self-asserted MCP high-value confirmation. Above INR 2,000 requires a server-issued, user/cart/confirmation-bound approval nonce.
- Audit fix: REST/MCP search safety parity and MCP ETA filtering.
- Mongo adapter now has domain indexes, hydration, awaited domain writes, and transaction-backed checkout; production mode wires it and fails closed without Mongo configuration.

## Verified by actual testing

- `npm run typecheck` passed.
- `npm run lint` passed.
- `npm run format:check` passed.
- `npm test -- --reporter=verbose`: 2 files, 8 tests passed, including official SDK initialization/discovery, bearer rejection, safety, high-value bypass regression, placement, tracking, and cancellation.
- `npm run build` passed for backend and frontend.
- `npm run seed:check`: valid true; 120 restaurants, 3,000 dishes, 120 restaurants with 25 dishes.
- `npm audit --omit=dev --audit-level=high`: 0 vulnerabilities.
- Built production startup without Mongo configuration failed closed as designed.
- `npm run atlas:verify` passed 19 real Atlas assertions; duplicate order count was 0.
- MCP Inspector successfully discovered all eight tools and invoked `view_cart` over authenticated HTTP.

## Files created/modified this milestone

Created: `AUDIT_REPORT.md`, `scripts/atlas-verification.ts`.
Modified: `apps/server/src/app.ts`, `apps/server/src/mcp.ts`, `apps/server/src/mongo-persistence.ts`, `apps/server/src/server.ts`, `apps/server/src/store.ts`, `packages/contracts/src/index.ts`, `tests/mcp.test.ts`, `package.json`, `PROGRESS.md`, `DECISIONS.md`, `ARCHITECTURE.md`, `REQUIREMENTS_MATRIX.md`, `WALKTHROUGH_GUIDE.md`, `CHANGELOG.md`, `README.md`, and this file.

## Architecture decisions

- REST, MCP, and future Genie use shared backend policy primitives; identity, prices, safety, confirmation, and order state remain server authoritative.
- The MCP surface remains exactly eight tools. High-value approval is a separate REST application stage; it is not human-consent evidence.
- Memory is explicit local-test persistence. Mongo is selected with `PERSISTENCE=mongodb`; production never silently falls back to memory.

## MongoDB Atlas environment configuration

- Local `.env` was created from the existing template, is Git-ignored, and is not tracked.
- Set `PERSISTENCE=mongodb` and `MONGODB_DB_NAME=twiggy_genie`.
- Generated a cryptographically random JWT secret without recording or displaying it.
- `MONGODB_URI` is configured privately in the ignored local `.env`; its value is never recorded here.

## MongoDB Atlas verification

- The URI was subsequently pasted privately and used without being printed.
- Direct Atlas connectivity passed: database `twiggy_genie`, ping passed, and index setup passed.
- Mongo-mode server startup passed, including dataset seed/hydration; `GET /health` returned HTTP 200 and reported the expected 3,000-dish dataset.
- Temporary verification script/logs were removed. The actual URI and generated JWT secret remain excluded from reports.

## Errors and resolutions

- Restricted sandbox returned `spawn EPERM` for Vitest/Vite; approved host execution passed the same tests/build.
- High-value MCP boolean bypass was found and removed; regression test passes.
- Initial Mongo wiring could consume local state before a transaction rejection; ordering was corrected so local state is consumed only after the persistence operation succeeds.

## Known limitations and blockers

- Full six-record injection matrix, 40-intent agent evaluation, public deployment, public health/MCP smoke, and Genie remain pending.

## Requirement coverage

| Group | Status |
|---|---|
| M1 | Local auth/profile/isolation implemented and tested |
| M2 | Commerce and Atlas durability/concurrency verified by the 19-assertion harness |
| M3 | Authenticated exact-eight-tool MCP verified locally and through MCP Inspector |
| M4 | Not started |
| M5 | Shared REST/MCP safety implemented; full adversarial matrix pending |
| M6 | Deterministic tests exist; 40-intent real-agent evaluation not started |
| G1-G3 | Deferred until Genie/UI phase |

## Git/deployment/external state

- Git: local `master`; latest checkpoint `a98fde1 Verify Atlas transactions and close backend gate`; no remote publication. Pre-existing `.vscode/settings.json` remains uncommitted.
- Deployment: not deployed; no public URL.
- Required external actions: run the full adversarial matrix and public smoke/deployment checks. Atlas credentials remain only in ignored `.env` and never in continuity files.

## Recommended next task

Run the Mongo integration and concurrent checkout matrix against a real transaction-capable database, then run MCP Inspector. Only after those gates pass should Phase 4 Genie work begin.
