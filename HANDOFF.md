# Project Handoff

**Last updated:** 2026-12-24 17:14:56 +05:30  
**Current phase:** Phase 2 foundation and deterministic Commerce API implemented locally; MCP/Genie phase not started.

## Completed functionality

- TypeScript monorepo foundation with pinned dependencies and lockfile.
- Express backend and React/Vite/Tailwind frontend shell.
- Dataset loader and idempotent MongoDB dataset adapter.
- Signup/login/profile, JWT auth, evaluation token endpoint, search/menu, centralized policy, isolated carts, previews, high-value approvals, order placement, tracking, lifecycle transitions, and cancellation.

## Verified through actual testing

- `npm run typecheck` passed.
- `npm test -- --reporter=verbose`: 1 file, 5 tests passed.
- `npm run seed:check`: 120 restaurants, 3,000 dishes, 120 restaurants with 25 dishes each; valid true.
- `npm run build`: backend TypeScript and frontend Vite builds passed.
- `npm run lint` and `npm run format:check` passed.
- Built server localhost HTTP flow passed: health true, isolated eval tokens, 18 search results, unsafe cart 409, order PLACED, replay 409, tracking PLACED, cross-user 404, cancellation preserved PLACED with `cancelledAt`.
- `npm audit --omit=dev`: 0 production vulnerabilities.
- Secret scan found no credential patterns; `.env` and `.venv` are ignored.

## Files created or modified

Created/modified implementation files include `package.json`, `package-lock.json`, `tsconfig.server.json`, `apps/server/src/{app,data,policy,store,types,server,mongo-persistence}.ts`, `packages/contracts/src/index.ts`, `scripts/seed-check.ts`, `tests/vertical-slice.test.ts`, `apps/web/*`, `.env.example`, and `vitest.config.ts`. Continuity/planning files were updated: `ARCHITECTURE.md`, `DECISIONS.md`, `IMPLEMENTATION_PLAN.md`, `REQUIREMENTS_MATRIX.md`, `WALKTHROUGH_GUIDE.md`, `README.md`, `PROGRESS.md`, `CHANGELOG.md`, and this file.

## Important architectural decisions

- One TypeScript monorepo; Express API and future MCP endpoint share the safety core.
- `MemoryStore` is the deterministic local adapter because Atlas credentials are unavailable.
- `MongoPersistenceAdapter` provides Atlas connection, indexes, and idempotent restaurant/dish seeding but is not wired into runtime yet.
- Preview IDs are user/cart-version bound and expiring; high-value orders require a separate approval nonce.
- Cancellation preserves the order lifecycle status and records `cancelledAt`.
- Vitest runs single-threaded to avoid restricted child-process spawning; built-server HTTP was separately verified.

## Commands executed and results

- `npm install` — dependencies installed; npm reported dev-tree vulnerabilities.
- `npm run typecheck` — passed.
- `npm test -- --reporter=verbose` — 5/5 passed.
- `npm run seed:check` — passed with 120/3,000/120 counts.
- `npm run build` — backend and frontend passed.
- `npm run lint` and `npm run format:check` — passed.
- `npm audit --omit=dev` — 0 production vulnerabilities.
- Built server plus PowerShell `Invoke-RestMethod` flow — passed safety, order, replay, tracking, isolation, and cancellation checks.

## Errors and resolutions

- npm initially required network/cache escalation; dependencies then installed.
- Vitest/tsx/Vite process spawning hit sandbox `EPERM`; commands were rerun with approved process-spawn permission and Vitest was configured for a single worker thread.
- Initial test used a dish without peanut allergen; dataset inspection corrected it to D0010.
- Vite root/Tailwind config resolution warnings were fixed with explicit web root and CommonJS/absolute content configuration.
- Cancellation incorrectly set `DELIVERED`; corrected to preserve status and set `cancelledAt`.
- Initial MongoDB/Zod versions had production audit findings; upgraded to MongoDB 7.10.1 and Zod 4.6.7, then reran the full gate with zero production vulnerabilities.

## Known bugs and limitations

- MongoDB adapter is not integrated into the HTTP app; no real Atlas transaction test has run.
- Runtime currently uses in-memory persistence and loses state on restart.
- MCP endpoint and Genie agent are not implemented.
- Full adversarial security matrix and 40-intent real-agent evaluation are pending.
- The full development dependency tree still reports transitive audit findings; `npm audit --omit=dev` reports zero production vulnerabilities. No forced audit fix was applied.
- Cancellation cutoff policy is implemented as PLACED/ACCEPTED-only but remains a competition-policy decision.

## Requirement coverage

| Group | Status |
|---|---|
| M1 | Locally implemented and tested: signup/login/profile/JWT/isolation |
| M2 | Locally implemented and tested; Atlas durability pending |
| M3 | Planned only; MCP endpoint and eight tools pending |
| M4 | Planned only; Genie pending |
| M5 | Core API safety implemented and tested; MCP/Genie parity pending |
| M6 | Deterministic foundation tests exist; real 25+/40 intent evaluation pending |
| G1-G3 | Deferred until core/MCP stability |

## Git and deployment

- Git: initialized on `master`; implementation commit `949ae06` (`Implement Phase 2 commerce foundation`) exists. This handoff refresh is the final documentation update before the next local commit; no remote was published.
- Deployment: not performed; no public URL exists.

## External dependencies and blockers

MongoDB Atlas transaction-capable URI, hosting accounts (Render/Vercel), LLM provider API key/model/budget, and GitHub publication approval. Never record actual credentials here.

## Recommended next task

Implement the authenticated remote Streamable HTTP MCP server with the eight mandatory tools, then verify the completed vertical slice using MCP Inspector before starting Genie.

