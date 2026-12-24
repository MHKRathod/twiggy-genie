# Architecture Decisions and Assumptions

## Confirmed by the brief

1. Preserve IDs from the supplied JSON/CSV files.
2. Use one shared Commerce safety core behind API, MCP, and Genie.
3. `/mcp` is authenticated Streamable HTTP and uses the official MCP TypeScript SDK.
4. Checkout requires a short-lived, single-use, user-bound cart snapshot confirmation.
5. `POST /api/eval/token` creates a fresh isolated evaluator identity.

6. Use a single monorepo and one backend service containing Commerce API, Genie orchestration, and the remote MCP endpoint; this is a selected engineering decision to minimize duplicated safety logic, not a requirement of the brief.

## Derived from the dataset

1. Restaurants have coordinates, but profiles/intents only provide city; delivery address coordinates must be collected during signup or deterministically resolved from a city center before ETA can be authoritative.
2. Dish allergens are an explicit normalized array in JSON and semicolon vocabulary in CSV. The observed vocabulary is `dairy`, `egg`, `gluten`, `peanut`, `shellfish`, `soy`, `tree_nut`.
3. Jain safety is represented by `jain_friendly`, not by an ingredient list. A Jain request must require this flag and conservatively reject ambiguous metadata.
4. Restaurant availability is `is_open`; nine of 120 restaurants are closed.

## Engineering assumptions requiring validation

1. MongoDB transactions will be available on the selected Atlas deployment; otherwise use atomic version predicates and idempotency keys with a documented fallback.
2. The LLM provider will support structured tool calls and streaming within deployment limits.
3. A deterministic geospatial ETA model will be used: Haversine distance from restaurant to stored user coordinates, a documented travel-speed factor, plus `prep_minutes`.
4. Explicit request budgets override profile defaults; a missing explicit budget falls back to the profile default.
5. A cart mutation increments a cart version and invalidates every prior preview.

## Open decisions

- Select the final low-cost hosting pair and LLM provider after compatibility checks.
- Confirm address capture/geocoding policy and whether to persist exact coordinates.
- Confirm cancellation cutoff and whether delivered orders are immutable.
- Confirm evaluator abuse-rate limits that cannot interfere with competition traffic.

## Continuity decision

The project will maintain `PROGRESS.md`, `DECISIONS.md`, `ARCHITECTURE.md`, `REQUIREMENTS_MATRIX.md`, `WALKTHROUGH_GUIDE.md`, `CHANGELOG.md`, and `HANDOFF.md` as milestone records. `HANDOFF.md` is the concise continuation source for a new AI assistant; it does not replace the detailed planning documents. This adds reporting discipline without changing runtime architecture.

## Phase 2 implementation decisions

- **Pinned stack:** Node 22.12.0, Express 5.1.0, Zod 4.6.7, React 19.0.0, Vite 6.0.5, TypeScript 5.7.2, Vitest 2.1.8, MongoDB driver 7.10.1, and bcryptjs 2.4.3. These versions installed, typechecked, tested, and built successfully in this workspace; the production dependency audit reports zero vulnerabilities.
- **Local persistence:** Use `MemoryStore` for deterministic local tests because no Atlas credentials are available. Alternative was an embedded database; memory keeps tests fast and exposes domain behavior clearly. Tradeoff: restart durability and real transaction semantics remain unverified.
- **Production persistence:** Added `MongoPersistenceAdapter` with indexes and idempotent dataset upserts. It is deliberately not wired into the server until an Atlas URI and transaction-capable tier are available.
- **Password hashing:** Used bcryptjs now to avoid native build friction; Argon2id remains preferred for a future hardening pass if compatible without destabilizing the deadline.
- **Test execution:** Configured Vitest single-thread mode because the restricted environment blocks child-process spawning. The suite still runs actual HTTP handlers via Supertest; the built server was also tested with real localhost HTTP requests.
- **Cancellation:** Cancellation preserves the lifecycle status and records `cancelledAt`; it no longer fabricates `DELIVERED`.
- Pin exact npm dependency versions and verify them with Node.js 22.12.0; no package manifest exists yet.

