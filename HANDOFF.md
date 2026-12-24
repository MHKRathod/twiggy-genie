# Project Handoff

**Last updated:** 2026-12-24 17:53 +05:30
**Current phase:** Phase 3.1 independent audit complete; stop before Genie/Phase 4.

## Completed functionality

- TypeScript monorepo with deterministic Commerce API, JWT/bcrypt authentication, eval-token isolation, dataset loader, carts, previews, high-value approval, order lifecycle/cancellation, React/Vite shell, and authenticated official-SDK MCP endpoint.
- Exact eight MCP tools: `search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, `cancel_order`.
- Audit fix: removed self-asserted MCP high-value confirmation. Above INR 2,000 requires a server-issued, user/cart/confirmation-bound approval nonce.
- Audit fix: REST/MCP search safety parity and MCP ETA filtering.
- Mongo adapter now has domain indexes, hydration, write-through hooks, and transaction-backed checkout; production mode wires it and fails closed without Mongo configuration.

## Verified by actual testing

- `npm run typecheck` passed.
- `npm run lint` passed.
- `npm run format:check` passed.
- `npm test -- --reporter=verbose`: 2 files, 8 tests passed, including official SDK initialization/discovery, bearer rejection, safety, high-value bypass regression, placement, tracking, and cancellation.
- `npm run build` passed for backend and frontend.
- `npm run seed:check`: valid true; 120 restaurants, 3,000 dishes, 120 restaurants with 25 dishes.
- `npm audit --omit=dev --audit-level=high`: 0 vulnerabilities.
- Built production startup without Mongo configuration failed closed as designed.

## Files created/modified this milestone

Created: `AUDIT_REPORT.md`.
Modified: `apps/server/src/app.ts`, `apps/server/src/mcp.ts`, `apps/server/src/mongo-persistence.ts`, `apps/server/src/server.ts`, `apps/server/src/store.ts`, `tests/mcp.test.ts`, `PROGRESS.md`, `DECISIONS.md`, `ARCHITECTURE.md`, `REQUIREMENTS_MATRIX.md`, `WALKTHROUGH_GUIDE.md`, `CHANGELOG.md`, and this file.

## Architecture decisions

- REST, MCP, and future Genie use shared backend policy primitives; identity, prices, safety, confirmation, and order state remain server authoritative.
- The MCP surface remains exactly eight tools. High-value approval is a separate REST application stage; it is not human-consent evidence.
- Memory is explicit local-test persistence. Mongo is selected with `PERSISTENCE=mongodb`; production never silently falls back to memory.

## Errors and resolutions

- Restricted sandbox returned `spawn EPERM` for Vitest/Vite; approved host execution passed the same tests/build.
- High-value MCP boolean bypass was found and removed; regression test passes.
- Initial Mongo wiring could consume local state before a transaction rejection; ordering was corrected so local state is consumed only after the persistence operation succeeds.

## Known limitations and blockers

- No Mongo URI or transaction-capable deployment was available; real transaction and cross-instance concurrency evidence is not claimed.
- MCP Inspector is unavailable; official SDK-client evidence is present.
- Complete adversarial matrix, six injection records, 40-intent agent evaluation, deployment, public health/MCP smoke, and Genie remain pending.

## Requirement coverage

| Group | Status |
|---|---|
| M1 | Local auth/profile/isolation implemented and tested |
| M2 | Local commerce implemented; Mongo durability/concurrency externally unverified |
| M3 | Authenticated exact-eight-tool MCP implemented and locally tested |
| M4 | Not started |
| M5 | Shared REST/MCP safety implemented; full adversarial matrix pending |
| M6 | Deterministic tests exist; 40-intent real-agent evaluation not started |
| G1-G3 | Deferred until Genie/UI phase |

## Git/deployment/external state

- Git: local `master`; audit changes are uncommitted; no remote or latest audit commit exists.
- Deployment: not deployed; no public URL.
- Required external actions: provide a transaction-capable Mongo deployment/URI, install or authorize MCP Inspector, then run concurrency and public smoke checks. Never place credentials in continuity files.

## Recommended next task

Run the Mongo integration and concurrent checkout matrix against a real transaction-capable database, then run MCP Inspector. Only after those gates pass should Phase 4 Genie work begin.
