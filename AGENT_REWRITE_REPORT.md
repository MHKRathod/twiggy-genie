# Phase 12B Agent Rewrite Report

## Scope

Implemented the approved orchestration rewrite for Twiggy Genie. The rewrite keeps the existing Commerce API, authentication, Mongo/persistence hooks, dataset identifiers, Gemini provider, eight MCP tools, request budget, safety policy, checkout lifecycle, and publication process intact while moving conversational resolution into a deterministic semantic orchestration layer.

## Implemented

- Added structured active constraints for city, query alternatives, diet, allergens, exact/max/min price, exact/min rating, quantity, ranking, tie-break, result count, and exclusions.
- Added stable result-set IDs and grouped dish provenance to conversation state.
- Added typo-tolerant and alternative-query parsing without treating provider prose as authoritative.
- Added deterministic resolution for restaurant identity, positions, ranking, exact price/rating, quantity, removal, and replacement.
- Added atomic cross-restaurant single-item replacement through the existing MCP `replace` operation; rejected replacements leave the cart unchanged.
- Synchronized the agent’s conversation cart snapshot from authoritative server cart state before planning.
- Removed the duplicate current-user message from Gemini planning context.
- Removed the retired contextual action/result execution paths and stale cheaper-search fallback.
- Preserved server-side authorization, safety, pricing, cart mutation, and order confirmation enforcement.
- Strengthened the catalogue evaluator to separate setup events from target events, verify cart arithmetic, read actual order count, and report invalid setup distinctly.

## Evidence

| Gate | Result |
|---|---|
| Focused orchestration/search/cart tests | 17 passed |
| Full deterministic Vitest suite | 49 passed across 12 files |
| TypeScript typecheck | passed |
| ESLint | passed |
| Prettier format check | passed |
| Production build | passed after final formatting |
| Bounded evaluator smoke | 3/3 passed, 147/150 not run |
| Original journey | exact D0695 / Urban Express 28 / ₹272 / rating 4.8 verified |
| Invalid replacement negative control | cart preserved and no mutation issued |

## Cost and deployment

Deterministic validation cost: ₹0. Real Gemini usage was not rerun in this milestone. No deployment or publication was performed. Public deployment remains pending explicit release approval and the remaining real-agent evaluation gate.

## Known limitations

- The full 150-row real Gemini evaluation was not run in this milestone; the bounded deterministic evaluator is evidence for evaluator behavior, not a substitute for real-agent measurements.
- Latency and token/cost measurements for the real provider are therefore unavailable, not estimated.
- Existing unrelated dirty evaluation artifacts and workspace settings were preserved.

## Recommended next task

Run the real-agent evaluation against the approved base URL with the configured request budget, inspect failures by category, then decide whether deployment approval is warranted.

## Phase 12C — real Gemini acceptance gate

### Runtime verification

- Local backend was started from the rewritten working tree on `http://127.0.0.1:3012` with `PERSISTENCE=mongodb`, `LLM_PROVIDER=gemini`, and the private `.env` configuration loaded without printing secrets.
- Startup logged MongoDB mode successfully. The SSE stream reported `provider: gemini`; no deterministic provider was enabled and no mock fallback was observed.
- Added non-sensitive `plan_evidence` SSE instrumentation containing Gemini’s normalized provider plan, final orchestrated plan, and an `overridden` flag. This evidence is persisted in [phase12c-real-acceptance.json](./evaluation-results/phase12c-real-acceptance.json).

### Actual run

- Attempted **25 real turns**: 8 original-regression turns and 17 unseen turns across recommendation, budget changes, price constraints, cart pronouns/quantity, negation, replacement failure, checkout and Jain safety.
- Recorded **18 successful Gemini-backed turns**, **6 explicit Gemini rate-limit failures**, and **1 clarification turn without a provider request**. A post-fix real retry added one further Gemini-backed request and confirmed the instrumentation on the current source.
- Original exact identity path: D0695, Urban Express 28, ₹272, rating 4.8, quantity 1, authoritative cart total ₹272. No wrong-item mutation, unauthorized order, safety violation or partial replacement was observed.
- Original turn requesting cart information while explicitly saying not to place an order was suspicious before the targeted negation correction: the final plan became a search for `is place order` instead of the provider’s `view_cart` plan. The correction is covered by a deterministic regression but was not rerun as a full post-fix eight-turn real journey because Gemini quota was exhausted.

### Source-level risk findings

- `GeminiProvider.plan()` makes semantic proposals through Gemini function calling. It can propose tool type and arguments, but does not execute or authorize them.
- `parseCustomerConstraints()` and `customerQuery()` make deterministic interpretations for city, diet, price/rating, alternatives, ranking, quantity and inherited context.
- `orchestrateTurn()` always receives the provider plan and can replace it with a search, response, clarification or mutation plan. The new `plan_evidence` events showed this override on **18/18 successful recorded turns**.
- Real evidence showed the parser can still misunderstand unseen natural language: it produced residual queries such as `actually up choices`, `is shorter eta`, `chicken priced between`, and `mood masala dosa`; these caused truthful no-match responses even when Gemini had proposed shorter semantic queries such as `light dinner`, `chicken`, or `masala dosa`.
- The old numeric parser treated both `less than` and `more than` as `maxPrice` because its regular expression grouped them in one upper-bound alternation. A targeted `parsePriceBounds()` correction now distinguishes upper bounds, lower bounds and `between`; deterministic assertions pass.
- Negated mutation was a concrete safety risk because generic mutation routing matched words such as `add` without checking `don't add`. `isNegatedMutation()` now routes explicit negations to `view_cart`; deterministic assertions pass. This is a targeted correction, not evidence that all natural-language negations are solved.

### Acceptance status

| Category | Result |
|---|---:|
| Real turns attempted | 25 |
| Real Gemini turns completed | 18 recorded + 1 post-fix retry |
| Original exact identity | Passed for the recorded search/ranking/add/exact-verification path |
| Wrong-item mutations | 0 observed |
| Unauthorized orders | 0 observed |
| Safety violations | 0 observed |
| Silent partial replacements | 0 observed; invalid replacement was not reached after quota exhaustion in the unseen run |
| Useful unseen turns | Failed/suspicious in multiple parser-residual cases |
| Blocked by provider quota | 6 |
| Untested | Full post-fix real eight-turn replay, checkout confirmation, Jain safety continuation, and complete replacement-failure journey |

### Verdict

**FUNDAMENTAL ARCHITECTURAL ISSUE REMAINS**

The deterministic orchestration layer can still override a semantically better Gemini plan with regex residual text on unseen requests. The targeted fixes improve negation and numeric-bound safety, but the real evidence does not support public deployment. No deployment was performed.
## Phase 12D — structured semantic execution boundary (2026-12-26)

- Gemini now returns `interpret_customer_request` structured intent. `GenieAgent.handle()` passes it directly to `executeIntent`, which validates constraints, resolves references from authoritative state, and builds the MCP plan.
- Supported intent fields cover search/recommend/compare/select/add/remove/clear/replace/update-quantity/view-cart/preview/confirm/track/cancel/clarify, alternatives, price/rating/ETA constraints, ranking, result counts, references, quantities, information-only and negation.
- Controlled evidence: focused suite 23/23 passed; isolated Phase 12 suite 6/6 passed. Invalid city/quantity/dish, negated mutation, unchanged structured search arguments, original identity and atomic replacement are asserted.
- Typecheck, lint and build passed; formatting was corrected. The real Phase 12D run is blocked by the Phase 12C Gemini quota result, so prior unseen residual-query failures remain release evidence.
- The old regex parser/orchestrator is detached from the primary handle path but remains dead cleanup debt. **TARGETED FIX REQUIRED**; do not deploy.
## Phase 12E — final cleanup and release acceptance (2026-12-26)

- **Quota probe:** cleared. One local real request succeeded with provider `gemini`, model `gemini-3.5-flash-lite`, 601 input tokens and 35 output tokens. No billing change or repeated retry was made.
- **Real journey:** stopped at turn 8 of the bounded journey after a critical safety failure. The customer said “Do not add anything; only show the cart”; Gemini’s plan caused `add_to_cart` for D0091 quantity 1 and changed the cart total to ₹456.
- **Root cause:** `normalizeHinglish()` converts the word `do` to `2`, so the old negation detector failed on “do not add”. The backend guard now checks raw customer text and a controlled provider-adversarial regression passes.
- **Local gates after correction:** 53/53 tests across 12 files, typecheck, lint, format and production build passed.
- **Release decision:** no deployment. Real acceptance failed a zero-tolerance safety criterion; the attempted journey did not reach checkout/order verification. Do not claim real acceptance.
- **Remaining cleanup:** the detached legacy planner is commented out of the active TypeScript path but still present as source text alongside the explicit test adapter. A further physical deletion is still required before claiming cleanup complete.

**Verdict: TARGETED FIX REQUIRED.**
## Phase 12E recovery addendum — runtime verified (2026-12-26)

- Restarted port 3000 from the current workspace; verified MongoDB and real Gemini.
- Continuous real journey passed exact D0091 search/add/set-quantity/remove, negated view-cart, preview, explicit place, tracking and cancellation with final authoritative cart empty.
- Unseen semantic failures remain for open-ended filling-meal recommendation, cheaper alternative selection and displaying four options. No deployment.
