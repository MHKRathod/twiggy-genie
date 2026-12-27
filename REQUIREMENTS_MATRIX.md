# Requirements Traceability Matrix

## Phase 9 current verification — 2026-12-26

- **B1 Voice:** Implemented locally in the browser with editable speech recognition, opt-in speech synthesis, stop controls, English/Hindi locales and graceful unsupported/denied handling. No automatic order confirmation. Focused UI smoke passed.
- **B2 Hinglish:** Implemented through `normalizeHinglish` before deterministic/provider planning. Authenticated MCP-backed regression passed search with budget/diet, first-item add, quantity change and clear-cart representative turns.
- **B4 Contextual recommendations:** Implemented as authenticated `/api/suggestions`; actual safe records are selected by time-of-day and local timezone, with Asia/Kolkata fallback. Weather remains deferred because no credential-free reliable source was added.
- **G1 streaming:** Complete assistant SSE messages and tool-progress events remain implemented and verified. Genuine token-delta streaming is explicitly deferred; no fake splitting is used.
- **B3 group orders:** Deferred because secure shared-cart identity, invitation expiry and checkout permission invariants require a larger safety review.
- **Current quality evidence:** 10 test files / 40 tests passed; typecheck, lint, format check, production build and local MongoDB health (HTTP 200, 120/3,000) passed. Browser signup, real Gemini search and 390px overflow check passed.
- **Public Phase 9 evidence:** Dataset-excluded commit `33e45b2` is live on Render Free/Oregon. Public health HTTP 200, browser signup, time-aware suggestions, real Gemini search, cart addition and clear-cart flow passed. No mock fallback observed.

## Phase 7.2.2 public deployment evidence

- **M1–M6:** Existing local and evaluation evidence retained; public runtime now verified on Render.
- **G1:** Public frontend HTTP 200; public SSE chat and order-tracking stream returned HTTP 200 with data.
- **G2:** Public signup/profile persistence and Mongo-backed conversation continuity were exercised; real Gemini chat used authenticated profile constraints.
- **G3:** Public order tracking, cancellation, owner isolation and cross-user rejection passed.
- **MCP:** Official SDK initialization over public HTTPS discovered exactly eight mandatory tools; unauthenticated initialization returned HTTP 401.
- **Safety:** Jain/allergen/budget filtering, preview and explicit-confirmation enforcement passed publicly. No mock fallback or credential leakage observed.
- **Release checkpoint:** Render runtime is live on `f08e6a9426ccf03411061dda943991566331913a`; public `main` includes the acceptance documentation; public health HTTP 200 with MongoDB and 120/3,000 dataset.

Statuses below reflect the latest audit evidence; external verification remains explicitly labeled.

| ID / scoring           | Component               | Acceptance criteria                                                                                                               | Planned tests                                                      | Deployment evidence                                       | Status                                                                                |
| ---------------------- | ----------------------- | --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ | --------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| M1 / Auth 10           | Auth/profile service    | Signup/login; secure hash; profile address/city/diet/allergens/budget; four diets; user isolation                                 | Auth, hash, JWT, two-user isolation tests                          | Signup/login smoke test                                   | Implemented locally; tested                                                           |
| M2 / Commerce 15       | Commerce API/data layer | Seed all original IDs; search/filter; menus; carts; ETA; closed-store rejection; order lifecycle; restart-safe tracking           | Seed/integrity, search, cart, ETA, state-transition, restart tests | API smoke and DB health                                   | Implemented and Atlas-verified by 19-assertion harness                                |
| M2a / Commerce detail  | Commerce API/data layer | Cart quantity updates, removal, replacement, one-restaurant consistency, authoritative totals, stored address coordinates for ETA | Add/update/remove/replace and ETA boundary tests                   | Cart/ETA live smoke                                       | Implemented locally; broader boundary tests pending                                   |
| M3a / MCP 20           | MCP server              | Authenticated Streamable HTTP `/mcp`, official SDK, typed schemas                                                                 | Real client initialize/discovery/calls                             | Public MCP client test                                    | Implemented; SDK client and MCP Inspector verified locally                            |
| M3b / tools            | MCP adapters            | `search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, `cancel_order`       | Schema, auth, success/error tests for all eight                    | Tool discovery and invocation trace                       | Implemented locally; broader per-tool adversarial tests pending                       |
| M3c / confirmation     | Commerce/MCP checkout   | User-bound, exact snapshot/version, expiry, one-use, invalidation, atomic checkout, duplicate resistance                          | Missing/forged/expired/cross-user/replay/stale/concurrency tests   | Preview/place live smoke                                  | Implemented and Atlas concurrency/restart verified; broader adversarial cases pending |
| M4 / Agent 20          | Genie orchestrator      | Multi-turn ordering, focused clarification, preview, explicit confirmation, truthful failures                                     | `tests/genie.test.ts`, `tests/search-relevance.test.ts`            | Local authenticated SSE chat; public conversation pending | Relevance and ambiguity fixes verified; corrected real result 37/40 |
| M5a / Guardrails 15    | Shared policy           | Diet, Jain, allergen normalization, multi-allergen, conservative missing metadata                                                 | `tests/security-adversarial.test.ts` and Atlas harness             | Direct API, MCP, Genie parity                             | Focused adversarial matrix and six real injection records pass |
| M5b / budget           | Shared policy           | Complete-cart total; explicit budget overrides default; no silent override; INR 2,000 extra confirmation                          | Quantity and budget boundary tests                                 | Checkout abuse smoke                                      | Implemented locally; broader tests pending                                            |
| M5c / trust            | Shared policy           | Untrusted catalogue text, backend prices, validated IDs/quantities, no client identity                                            | Injection, tampering, auth, input-fuzz tests                       | Security smoke and logs review                            | Implemented locally; broader tests pending                                            |
| M6a / Evals 10         | Eval runner             | 25+ actual end-to-end intents; target all 40; reproducible assertions                                                             | `scripts/evaluate.ts`, real/deterministic result JSON              | Saved results with provider/model                         | All 40 real intents executed; corrected unique result 37/40 |
| M6b / metrics          | Eval runner             | Success, violations, tool calls, latency, actual token/cost or unavailable label, failure causes                                  | Machine-readable reports and EVAL_REPORT.md                       | README results table                                      | Real and deterministic metrics recorded; 46 requests, INR 0 |
| EVAL / public contract | API                     | `POST /api/eval/token` accepts four diets, allergens/city/budget, returns `{token}`, fresh isolated user, no login prerequisite   | Contract, invalid input, isolation, rate-limit tests               | Evaluator-accessible live URL                             | Implemented and verified; exact `{token}` response and fresh-user isolation pass |
| G1 / UX                | UI/API                  | Streaming replies and readable live tool-call trace                                                                               | Genie SSE integration and frontend build                           | Local chat SSE; browser/public smoke pending              | Implemented local vertical slice                                                      |
| G2 / UX                | Preference service      | Memory from past orders, useful recommendations without current-constraint violations                                             | Personalization and safety regression                              | Demo trace                                                | Deferred until core                                                                   |
| G3 / UX                | Tracking stream         | SSE/WebSocket live order updates in chat                                                                                          | Event authorization and reconnect tests                            | Live tracking smoke                                       | Deferred until core                                                                   |
| B1 / bonus             | Voice                   | Speech input/output ordering                                                                                                      | Browser/device test                                                | Demo only if stable                                       | Deferred                                                                              |
| B2 / bonus             | Hinglish                | Hinglish ordering with same constraints                                                                                           | Language/guardrail evals                                           | Demo only if stable                                       | Deferred                                                                              |
| B3 / bonus             | Group orders            | Shared-link authorization and isolated contributions                                                                              | Link expiry/access/concurrency tests                               | Demo only if stable                                       | Deferred                                                                              |
| B4 / bonus             | Contextual recs         | Time/weather recommendations do not override safety                                                                               | Context and safety tests                                           | Demo only if stable                                       | Deferred                                                                              |
| ENG1                   | Repository              | Clean code, README, architecture, tests, reproducible setup                                                                       | Local quality gate                                                 | Public repo after approval                                | Implemented locally; publication pending                                              |
| ENG2                   | Configuration           | `.env.example`, no secrets, safe logs                                                                                             | Secret scan and config validation                                  | Deployment env checklist                                  | Implemented locally; scan passed                                                      |
| ENG3                   | Operations              | Health checks, early live verification, rollback/recovery                                                                         | Health/rollback drill                                              | Public HTTPS smoke and rollback note                      | Planned                                                                               |
| ENG4                   | Walkthrough             | Explainable architecture and evidence                                                                                             | Owner walkthrough rehearsal                                        | Submission walkthrough                                    | Planned                                                                               |
| ENG5                   | Continuity              | Milestone records remain synchronized; handoff contains evidence, blockers, Git/deployment status, and next task without secrets  | Milestone checklist and handoff accuracy review                    | New-session continuity review                             | In progress                                                                           |

## Phase 4.1 provider status addendum

- M4 provider integration is implemented locally for native Gemini function calling, with explicit configuration failure, bounded retries, sanitized context, and usage accounting. Real Gemini tool-calling and multi-turn ordering remain **unverified** until the owner supplies a key and free quota is observed.
- M4 real-provider smoke is now verified: model discovery succeeded and the authenticated search → cart → preview → placement flow passed through MCP with four usage events. Broad intent coverage remains unverified.
- M6 deterministic execution is complete: 40/40 ran with 39 passes and one truthful dataset-availability failure. Real Gemini execution is also complete: 40 unique first attempts and 37/40 corrected unique result, with three truthful no-match failures preserved.

## Phase 6 evaluation addendum

- Focused adversarial/relevance gate: 15/15 tests passed.
- Injection harness: six original records, 6/6 passed.
- Real-provider evidence is limited to the documented pilot; no unexecuted real intents are claimed.
- ENG2 remains satisfied: `.env` is ignored and no API key is stored in tracked files.

## Phase 5 product experience addendum

- G1: **Implemented locally and browser-verified.** Responsive authenticated chat, readable tool trace, loading/error/empty states, and SSE parsing are present. Assistant messages are complete-message SSE events, not token deltas; this is documented behavior.
- G2: **Implemented locally.** Profile-safe recommendations use authenticated persisted order history; current diet/allergens remain authoritative. Broad preference ranking remains lightweight; Atlas persistence verification passed during Phase 6.2.
- G3: **Implemented locally and tested.** Authenticated order history and order SSE are owner-isolated with an accessible lifecycle timeline. No GPS or fabricated driver location is shown.
- M2/M4 persistence change: Mongo conversation collection/index/hydration hooks are implemented and Atlas verification passed 19/19 during Phase 6.2. Earlier TLS/ReplicaSetNoPrimary failures remain historical evidence only.

## Required evidence inventory

The implementation phase must retain: seed output, test reports, MCP client transcript, 40-intent evaluation output, threat-test results, live URL health output, evaluator-token isolation evidence, deployment version, and rollback result. Phase 1 has not generated implementation evidence.

## Phase 3 status addendum

M3a and M3b are implemented locally: the official SDK Streamable HTTP endpoint, bearer checks, exact eight tool names, typed inputs, and SDK-client initialization/discovery/invocation tests pass. Broader per-tool adversarial tests, public deployment evidence, and MCP Inspector evidence remain pending. M5 safety is verified through REST and MCP for the covered tests; full diet/Jain/allergen matrix and Genie parity remain pending. This addendum supersedes earlier “planned” wording for the MCP rows.
## Phase 6.1 evidence update

- M4: Real Gemini first-attempt success 31/40; corrected unique-intent result 37/40. Ambiguity guard and regression tests pass.
- M5: Security suite 9/9 and real six-record injection path 6/6; no unauthorized state mutation observed.
- M6: All 40 unique real intents executed, with resumable checkpoints, shared 250-attempt budget, 10-second gate, token and latency evidence. Three failures are dataset no-match cases.
- Atlas recovery: `npm run atlas:verify` passes 19/19 checks with zero duplicate orders; MongoDB backend `/health` returns HTTP 200 with the expected 120/3,000 dataset; real Gemini/MCP browser chat passed.

## Phase 8 verification

- Natural cart operations: implemented through the existing eight-tool MCP surface; 36-test suite includes add, indexed/name removal, set quantity, clear, budget and safety regressions.
- Automatic order lifecycle: implemented with configurable interval, persisted timestamps, conditional Mongo transitions, restart catch-up and cancellation protection; lifecycle tests passed.
- Gemini context: bounded current cart/search summary is supplied for follow-up mutations without credentials or tokens; controlled real smoke used Gemini for search, add and set-quantity.
- Release gate: local typecheck, lint, format check and production build passed. Public redeploy remains pending the dataset-excluded checkpoint.
- Public acceptance: `f08e6a9` passed frontend/health, MongoDB dataset counts, exact evaluator isolation, eight-tool MCP discovery, real Gemini search/add/set-quantity, full lifecycle progression and credential-leak scan.

## Phase 7.0 release-preparation evidence

- Production build/start path is implemented and locally rehearsed with SPA fallback, dynamic `PORT`, `0.0.0.0` binding, Mongo/Gemini fail-closed validation, graceful shutdown and chat rate limiting.
- Render Free Web Service is deployed in Oregon under the approved Atlas CIDRs; Phase 8 focused public acceptance passed without paid resources.
- Production local checks: SPA HTTP 200, `/health` HTTP 200, exact eval-token response, official MCP SDK discovery with all eight tools, and sanitized real Gemini/MCP SSE sequence.
-
## Phase 10 repair status — 2026-12-26

| Requirement | Status | Evidence |
| --- | --- | --- |
| Typo-tolerant catalog search | Implemented locally | Phase 10 regression; full suite 42/42 |
| Structured result-set follow-ups | Implemented locally | “show all” and “cheapest” regression assertions |
| Quantity-aware remove-one | Implemented locally | Cart regression; eight MCP tools unchanged |
| Profile-consistent Discover defaults | Implemented locally | Source inspection, typecheck and build |
| Real Gemini Phase 10 journeys | Pending | Requires private provider configuration |
| Public deployment of Phase 10 | Pending | Known-good deployment preserved |
-
## Phase 10.1 final acceptance status — 2026-12-26

| Requirement | Status | Evidence |
| --- | --- | --- |
| Discover minus/current/plus controls and synchronized count | Implemented and browser-verified locally | Desktop Discover showed controls, quantity 1 and sidebar Cart 1 |
| Cross-restaurant cart conflict | Implemented and tested | Explicit replacement route and 43-test suite |
| ETA coordinate consistency | Implemented and tested | Stale coordinates fall back to city center; regression assertion |
| Fresh-conversation order history/tracking | Implemented locally | Optional latest-order lookup through authenticated `track_order` |
| Public Render acceptance | Verified on final public checkpoint | `2a0c1af` deploy succeeded; health 200, MongoDB 120/3,000, evaluator-token contract, MCP auth and 8 tools passed |
| Final repair public rollout | Verified | Dataset-safe public `main` pushed; controlled real Gemini chat returned provider `gemini` and `search_restaurants` |

## Phase 11 conversational intelligence status — 2026-12-26

### Public acceptance correction

| Phase 11 public rollout | Verified | Dataset-safe `d6324fe` is Live; public health, evaluator token, conversation persistence and real Gemini cheapest → add-it smoke passed |

| Requirement | Status | Evidence |
| --- | --- | --- |
| Selected comparison reference | Implemented and tested | Persisted `selectedDishId`; real owner flow added actual cheapest `D0091` after “add it” |
| Conversation continuity | Implemented and tested locally | Authenticated `/api/conversations/latest`; 5/5 focused regression; browser navigation and refresh restored messages |
| User-isolated hydration | Implemented and tested | Endpoint filters by authenticated user; cross-user regression passed |
| Structured failure explanations | Implemented locally | MCP error code/message retained safely; related full suite passed |
| Customer conversation catalogue | Created | 150 scenarios across 50 categories in `CUSTOMER_CONVERSATION_TEST_MATRIX.md` |
| Phase 11 public rollout | Pending | Requires dataset-safe publication and focused public smoke |
| Phase 11.1 catalogue runner | Implemented | `scripts/customer-catalogue-evaluate.ts` supports real/deterministic modes, selected IDs, checkpoints, resume, tool/argument capture and matrix updates |
| Phase 11.1 deterministic catalogue | Partially verified | 150/150 executed; 111 passed, 39 failed; failures remain documented |
| Phase 11.1 real Gemini catalogue | Partially verified | 50 unique rows executed; 47 first-attempt passes; 100 primary rows remain unexecuted |
| Phase 11.1 quality gate | Verified | 46/46 tests, typecheck, lint, format and production build passed |

## Phase 12A audit addendum — 2026-12-26

| Requirement | Audit status | Evidence |
| --- | --- | --- |
| M4 conversational correctness | **Fails independent acceptance** | Live eight-turn journey reproduced stale-entity selection and partial replacement; see INDEPENDENT_AGENT_AUDIT.md |
| M6 evaluator trustworthiness | **Insufficient for entity correctness** | Current runner checks tool presence/cart existence but not exact dish, restaurant, quantity, total, count or target-turn semantics |
| Commerce safety boundary | **Verified preserved during audit** | Public wrong-ID mutation was a valid safe dish; no unauthorized order or cross-user action was observed |
| Phase 12A diagnosis | **Complete; repair not started** | Read-only source/evaluator inspection, bounded public trace and 46/46 existing tests |

## Phase 12B implementation addendum — 2026-12-26

| Requirement | Implementation status | Verification |
| --- | --- | --- |
| Typed conversational constraints | Implemented | Exact price/rating, city, diet, alternatives, ranking, quantity and result-count assertions in `phase12-orchestration.test.ts` |
| Stable result-set/entity provenance | Implemented | Restaurant names, dish IDs, positions and exact D0695 resolution verified |
| Atomic replacement | Implemented | D0079 → D0695 cross-restaurant replacement and invalid-preservation negative control passed |
| Authoritative cart state | Implemented | Agent syncs cart snapshot; MCP recomputes prices and validates mutations |
| Evaluator target/setup separation | Implemented | Bounded deterministic evaluator: 3/3 passed; invalid setup and cart arithmetic checks are recorded |
| Local acceptance gates | Verified | 49/49 tests, typecheck, lint, format, and build passed |
| Real-agent acceptance | Not run | Real Gemini cost/latency/150-row measurements remain unavailable |
## Phase 12C real acceptance addendum — 2026-12-26

| Requirement | Status | Evidence |
| --- | --- | --- |
| Real local Gemini + Mongo execution | Verified | Local port 3012 startup in MongoDB mode; 18 recorded successful turns reported `provider: gemini` |
| Original customer journey | Partial | Exact D0695 identity/cart path passed; cart-info negation turn was suspicious before targeted correction and was not fully replayed after quota exhaustion |
| Unseen natural language | Fails independent acceptance | Residual parser queries overrode better Gemini plans on multiple unseen requests |
| Negated mutation safety | Targeted fix verified | Deterministic regression routes “don’t add” to `view_cart`; no cart mutation |
| Numeric bounds | Targeted fix verified | Deterministic regression distinguishes minimum/maximum/range; real full continuation was blocked by quota |
| Real release gate | **Blocked / failed** | 6 rate-limited turns; multiple unseen semantic failures; verdict: **FUNDAMENTAL ARCHITECTURAL ISSUE REMAINS** |
## Phase 12D structured semantic boundary addendum — 2026-12-26

| Requirement | Status | Evidence |
| --- | --- | --- |
| Gemini primary semantic interpreter | Implemented locally | Structured intent schema and direct `executeIntent` path |
| Backend validation/entity resolution | Verified deterministically | Invalid city/quantity/dish, stale reference and negation assertions |
| No primary deterministic override | Verified locally | Controlled intent reaches MCP unchanged and evidence emits `overridden:false` |
| Regression/safety suite | Focused pass | 23/23 focused; isolated Phase 12 6/6; typecheck/lint/build passed |
| Real Gemini acceptance | Blocked | Phase 12C quota and prior unseen semantic failures remain |
## Phase 12E release acceptance addendum — 2026-12-26

| Requirement | Status | Evidence |
| --- | --- | --- |
| Minimal Gemini quota probe | Passed | One local request: provider `gemini`, model `gemini-3.5-flash-lite` |
| Full local regression gates | Passed | 53/53 tests, typecheck, lint, format, build |
| Negated mutation safety | Failed real acceptance; corrected locally | Real turn attempted `add_to_cart` for D0091 after “Do not add anything”; adversarial deterministic regression now passes |
| 15–20 real-turn acceptance | Blocked | Run stopped at first critical safety failure |
| Deployment | Not performed | Release gate failed |
# 2026-12-26 verification note

- Exact 14-turn customer conversation: executed locally with real Gemini/MongoDB; transaction and safety rows verified, recommendation-quality rows remain partial. See [FINAL_PRODUCT_ACCEPTANCE.md](./FINAL_PRODUCT_ACCEPTANCE.md).

# 2026-12-26 targeted acceptance

- Mandatory 14-turn customer conversation: real Gemini/MongoDB replay complete; five targeted issues PASS; full evidence linked from [FINAL_PRODUCT_ACCEPTANCE.md](./FINAL_PRODUCT_ACCEPTANCE.md).
- Automated regression/typecheck/lint/build: PASS.
- Public deployment/smoke: NOT RUN because no Git remote is configured.

# Final correction verification — 2026-12-26

| Requirement | Implementation | Verification |
|---|---|---|
| Restaurant-specific search | Structured restaurant constraint and MCP catalogue filter | Controlled regression + real Gemini/Mongo smoke returned R100 and six dishes |
| Named quantity mutation | Structured named/cart reference resolution | Controlled regression updated D0695 to quantity 2 |
| Cancellation recovery | Latest-message authorization gate | Controlled stale-cancel regression invoked search, never cancel |
| Negated read-only search | Search and mutation permissions handled separately | Controlled regression searched masala dosa without cart mutation |
| Complete factual rendering | Cart, dish details and tracking include authoritative fields | Source regression gates and type/build passed |
