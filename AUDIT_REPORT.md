# Phase 3.1 Independent Audit Report

**Date:** 2026-12-24 17:52 +05:30  
**Scope:** M1, M2, M3, and M5 only. Genie/Phase 4 was not started.

## Executive summary

The audit found and corrected a real high-value checkout bypass in the MCP adapter. A direct MCP caller could supply `highValueExplicitConfirmation: true`; the handler treated that client assertion as a substitute for the separate approval stage. The MCP schema no longer exposes that field and high-value placement now requires a server-issued approval nonce bound to the authenticated user, confirmation, cart version, and expiry.

The audit also corrected REST/MCP search parity so results are filtered through the authenticated profile safety policy, and MCP now applies ETA filtering. A Mongo persistence adapter was added to persist domain records, hydrate the runtime, create required indexes, and execute confirmation consumption/order creation/cart clearing in a Mongo transaction. Production startup wires this adapter when `PERSISTENCE=mongodb` and fails closed when Mongo configuration is absent.

**Verdict: CONDITIONAL PASS.** Local deterministic and real SDK-client checks pass. Real Mongo transaction/concurrency evidence, MCP Inspector evidence, and public deployment evidence remain unavailable because no database/hosting credentials or Inspector installation were provided.

## Findings and fixes

| Severity | Finding | Resolution |
|---|---|---|
| High | MCP accepted a self-asserted `highValueExplicitConfirmation` boolean. | Removed the field from the tool schema and handler; a REST-issued approval nonce is mandatory above INR 2,000. |
| Medium | MCP search omitted ETA filtering and search paths could show dishes unsafe for the authenticated profile. | Both paths call `checkDish`; MCP applies `estimateEta`. |
| Medium | Mongo adapter was only a dataset seeder and was not runtime-wired. | Added domain persistence hooks, hydration, indexes, transaction-backed checkout, and production startup wiring. |

## High-value bypass reproduction and fix

1. Create an evaluator token with a budget above INR 2,000.
2. Add seven copies of `D0001` (authoritative total INR 2,401) and preview.
3. Call MCP `place_order` with `confirmationId`, `explicitConfirmation: true`, and `highValueExplicitConfirmation: true`.
4. After the fix, the unknown field is removed by the SDK and the server returns `HIGH_VALUE_APPROVAL_REQUIRED`; no order is created.
5. Call REST `POST /api/orders/approve`, then MCP `place_order` with the returned nonce. The order succeeds once.

This protocol-level approval capability is not proof of genuine human consent. Future Genie UI consent must remain a separate user interaction.

## Verification matrix

| Area | Status | Evidence |
|---|---|---|
| M1 auth/profile/isolation | Implemented and locally verified | `tests/vertical-slice.test.ts` |
| M2 dataset/search/cart/checkout/lifecycle | Implemented locally; Mongo durability insufficiently verified | Seed check, REST vertical slice, adapter review |
| M3 authenticated MCP and exact eight tools | Implemented and locally verified | Official SDK client in `tests/mcp.test.ts` |
| M3 high-value approval | Fixed and locally verified | MCP bypass regression and REST approval flow |
| M5 safety | Implemented and partially verified | Shared policy and REST/MCP tests |
| Mongo transaction atomicity | Implemented but unverified | Requires transaction-capable Mongo deployment |
| Concurrent checkout across instances | Unverified | Requires real Mongo integration run |
| MCP Inspector | Unverified | Inspector unavailable |

## Commands and actual results

- `npm run typecheck` — passed.
- `npm run lint` — passed.
- `npm run format:check` — passed.
- `npm test -- --reporter=verbose` — 2 files, 8 tests passed.
- `npm run build` — backend and frontend builds passed.
- `npm run seed:check` — valid true; 120 restaurants, 3,000 dishes, 120 restaurants with 25 dishes.
- `npm audit --omit=dev --audit-level=high` — 0 vulnerabilities.
- Production startup without `MONGODB_URI` — failed closed as designed.

The restricted sandbox initially returned `spawn EPERM` for Vitest/Vite; the same commands passed with approved host process execution. No source failure was attributed to that restriction.

## Remaining blockers and release decision

No Mongo URI or transaction-capable deployment was available; no real transaction or cross-instance concurrency result is claimed. MCP Inspector, the complete adversarial matrix, 40-intent agent evaluation, deployment, and public smoke tests remain pending. Phase 4 is **not yet safe to begin**. Genie was not implemented.

## Phase 3.2 Atlas verification addendum

Atlas is now configured privately in the ignored `.env`. `npm run atlas:verify` passed 19 assertions against the real database: transaction commit, rollback, confirmation consumption, order creation, cart clearing/versioning, invalidation, cross-instance checkout, concurrent cart mutation protection, stale cart/profile rejection, cancellation persistence, and restart hydration. The harness reported `duplicateOrders: 0` and cleaned only isolated test users/orders; the catalogue was preserved.

MCP Inspector v1 was executed against a Mongo-mode server. `tools/list` discovered all eight mandatory tools and Inspector `tools/call view_cart` succeeded with authenticated HTTP. Inspector emitted only its upstream deprecation warning; no credentials were printed or persisted.

One implementation defect was found and fixed during Atlas verification: concurrent `createUser` background upserts could collide on the unique email index; background user/cart writes were removed and creation is now awaited by HTTP routes. A second defect was fixed where post-transaction cart saving conflicted with the Mongo transaction's version increment. The final Atlas run passed after both fixes.

**Updated verdict: CONDITIONAL PASS.** Atlas transaction, rollback, cross-instance, restart, and Inspector evidence now exists. Full six-record injection matrix, 40-intent agent evaluation, public deployment, and Genie remain outside this phase.
