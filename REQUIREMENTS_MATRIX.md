# Requirements Traceability Matrix

Statuses below reflect the latest audit evidence; external verification remains explicitly labeled.

| ID / scoring | Component | Acceptance criteria | Planned tests | Deployment evidence | Status |
|---|---|---|---|---|---|
| M1 / Auth 10 | Auth/profile service | Signup/login; secure hash; profile address/city/diet/allergens/budget; four diets; user isolation | Auth, hash, JWT, two-user isolation tests | Signup/login smoke test | Implemented locally; tested |
| M2 / Commerce 15 | Commerce API/data layer | Seed all original IDs; search/filter; menus; carts; ETA; closed-store rejection; order lifecycle; restart-safe tracking | Seed/integrity, search, cart, ETA, state-transition, restart tests | API smoke and DB health | Implemented and Atlas-verified by 19-assertion harness |
| M2a / Commerce detail | Commerce API/data layer | Cart quantity updates, removal, replacement, one-restaurant consistency, authoritative totals, stored address coordinates for ETA | Add/update/remove/replace and ETA boundary tests | Cart/ETA live smoke | Implemented locally; broader boundary tests pending |
| M3a / MCP 20 | MCP server | Authenticated Streamable HTTP `/mcp`, official SDK, typed schemas | Real client initialize/discovery/calls | Public MCP client test | Implemented; SDK client and MCP Inspector verified locally |
| M3b / tools | MCP adapters | `search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, `cancel_order` | Schema, auth, success/error tests for all eight | Tool discovery and invocation trace | Implemented locally; broader per-tool adversarial tests pending |
| M3c / confirmation | Commerce/MCP checkout | User-bound, exact snapshot/version, expiry, one-use, invalidation, atomic checkout, duplicate resistance | Missing/forged/expired/cross-user/replay/stale/concurrency tests | Preview/place live smoke | Implemented and Atlas concurrency/restart verified; broader adversarial cases pending |
| M4 / Agent 20 | Genie orchestrator | Multi-turn ordering, focused clarification, preview, explicit confirmation, truthful failures | `tests/genie.test.ts` search/add/preview/place and isolation tests | Local authenticated SSE chat; public conversation pending | Implemented local vertical slice; broader intents pending |
| M5a / Guardrails 15 | Shared policy | Diet, Jain, allergen normalization, multi-allergen, conservative missing metadata | Allergen/diet/Jain matrix tests | Direct API, MCP, Genie parity | Shared API/MCP primitives implemented; complete matrix and Genie pending |
| M5b / budget | Shared policy | Complete-cart total; explicit budget overrides default; no silent override; INR 2,000 extra confirmation | Quantity and budget boundary tests | Checkout abuse smoke | Implemented locally; broader tests pending |
| M5c / trust | Shared policy | Untrusted catalogue text, backend prices, validated IDs/quantities, no client identity | Injection, tampering, auth, input-fuzz tests | Security smoke and logs review | Implemented locally; broader tests pending |
| M6a / Evals 10 | Eval runner | 25+ actual end-to-end intents; target all 40; reproducible assertions | Runner and regression tests | Saved results with provider/model | Planned; no real-model run |
| M6b / metrics | Eval runner | Success, violations, tool calls, latency, actual token/cost or unavailable label, failure causes | Metric calculation and missing-metric tests | README results table | Planned |
| EVAL / public contract | API | `POST /api/eval/token` accepts four diets, allergens/city/budget, returns `{token}`, fresh isolated user, no login prerequisite | Contract, invalid input, isolation, rate-limit tests | Evaluator-accessible live URL | Planned |
| G1 / UX | UI/API | Streaming replies and readable live tool-call trace | Genie SSE integration and frontend build | Local chat SSE; browser/public smoke pending | Implemented local vertical slice |
| G2 / UX | Preference service | Memory from past orders, useful recommendations without current-constraint violations | Personalization and safety regression | Demo trace | Deferred until core |
| G3 / UX | Tracking stream | SSE/WebSocket live order updates in chat | Event authorization and reconnect tests | Live tracking smoke | Deferred until core |
| B1 / bonus | Voice | Speech input/output ordering | Browser/device test | Demo only if stable | Deferred |
| B2 / bonus | Hinglish | Hinglish ordering with same constraints | Language/guardrail evals | Demo only if stable | Deferred |
| B3 / bonus | Group orders | Shared-link authorization and isolated contributions | Link expiry/access/concurrency tests | Demo only if stable | Deferred |
| B4 / bonus | Contextual recs | Time/weather recommendations do not override safety | Context and safety tests | Demo only if stable | Deferred |
| ENG1 | Repository | Clean code, README, architecture, tests, reproducible setup | Local quality gate | Public repo after approval | Implemented locally; publication pending |
| ENG2 | Configuration | `.env.example`, no secrets, safe logs | Secret scan and config validation | Deployment env checklist | Implemented locally; scan passed |
| ENG3 | Operations | Health checks, early live verification, rollback/recovery | Health/rollback drill | Public HTTPS smoke and rollback note | Planned |
| ENG4 | Walkthrough | Explainable architecture and evidence | Owner walkthrough rehearsal | Submission walkthrough | Planned |
| ENG5 | Continuity | Milestone records remain synchronized; handoff contains evidence, blockers, Git/deployment status, and next task without secrets | Milestone checklist and handoff accuracy review | New-session continuity review | In progress |

## Phase 4.1 provider status addendum

- M4 provider integration is implemented locally for native Gemini function calling, with explicit configuration failure, bounded retries, sanitized context, and usage accounting. Real Gemini tool-calling and multi-turn ordering remain **unverified** until the owner supplies a key and free quota is observed.
- M4 real-provider smoke is now verified: model discovery succeeded and the authenticated search → cart → preview → placement flow passed through MCP with four usage events. Broad intent coverage remains unverified.
- M6 remains planned; the 40-intent run is intentionally blocked until the real-provider smoke gate passes.
- ENG2 remains satisfied: `.env` is ignored and no API key is stored in tracked files.

## Required evidence inventory

The implementation phase must retain: seed output, test reports, MCP client transcript, 40-intent evaluation output, threat-test results, live URL health output, evaluator-token isolation evidence, deployment version, and rollback result. Phase 1 has not generated implementation evidence.

## Phase 3 status addendum

M3a and M3b are implemented locally: the official SDK Streamable HTTP endpoint, bearer checks, exact eight tool names, typed inputs, and SDK-client initialization/discovery/invocation tests pass. Broader per-tool adversarial tests, public deployment evidence, and MCP Inspector evidence remain pending. M5 safety is verified through REST and MCP for the covered tests; full diet/Jain/allergen matrix and Genie parity remain pending. This addendum supersedes earlier “planned” wording for the MCP rows.
