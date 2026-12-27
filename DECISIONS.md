# Architecture Decisions and Assumptions

## 2026-12-26 — Phase 9 bonus foundations

- **Voice:** Use browser-native Web Speech APIs rather than a paid transcription/TTS service. Recognition only fills editable text; it cannot authorize checkout.
- **Hinglish:** Normalize a bounded vocabulary and common grammatical connectors before intent extraction, while retaining the original message for conversation history. Backend policy and MCP remain authoritative.
- **Contextual suggestions:** Add one authenticated `/api/suggestions` endpoint using actual dataset dishes, profile safety checks, city/open filtering and browser timezone. Weather is deferred to avoid an unverified external dependency.
- **Deferred group orders and token streaming:** Do not add multi-user shared-cart permissions or simulated token deltas in this milestone. Existing eight-tool checkout and truthful complete-message SSE are preserved.
- **Local proxy compatibility:** Target `127.0.0.1` in Vite because Windows/browser `localhost` resolved to `::1` while the backend listened on IPv4.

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
- **Local persistence:** Use `MemoryStore` for deterministic local tests; Atlas is the configured production persistence. Memory keeps tests fast and exposes domain behavior clearly. Atlas transaction, restart, and concurrency evidence is maintained separately in `AUDIT_REPORT.md`.
- **Production persistence:** `MongoPersistenceAdapter` is wired when `PERSISTENCE=mongodb`, with indexes, dataset upserts, hydration, awaited domain writes, and transaction-backed checkout.
- **Password hashing:** Used bcryptjs now to avoid native build friction; Argon2id remains preferred for a future hardening pass if compatible without destabilizing the deadline.
- **Test execution:** Configured Vitest single-thread mode because the restricted environment blocks child-process spawning. The suite still runs actual HTTP handlers via Supertest; the built server was also tested with real localhost HTTP requests.
- **Cancellation:** Cancellation preserves the lifecycle status and records `cancelledAt`; it no longer fabricates `DELIVERED`.
- Pin exact npm dependency versions and verify them with Node.js 22.12.0; no package manifest exists yet.

## Phase 3 implementation decisions

- **MCP SDK/transport:** Install and pin the official `@modelcontextprotocol/sdk@1.32.3`. Use `McpServer` with `StreamableHTTPServerTransport` in JSON-response Streamable HTTP mode at `/mcp`; this is verified with the SDK `Client`, not a handwritten JSON-RPC substitute.
- **MCP session model:** Use stateless transport instances per authenticated request. This avoids cross-user in-memory session state; bearer authentication is revalidated on every request. Tradeoff: no server-pushed SSE stream yet.
- **MCP tool surface:** Expose exactly the eight mandatory names. High-value MCP checkout uses `place_order` twice: `stage=approve` issues a server nonce, then `stage=commit` consumes it. No self-asserted high-value boolean is accepted.
- **Shared safety:** MCP imports the same `checkDish`, `checkBudget`, `validateCart`, cart snapshot, ETA, and order-state primitives used by REST. It does not trust client prices or identity.
- **Production persistence gate:** Keep `MemoryStore` for deterministic local tests. Server startup fails closed when production/Mongo mode is selected but the Mongo-backed commerce runtime is unavailable; it never silently falls back to memory. Real Atlas transactions and cross-instance behavior are verified by `npm run atlas:verify`.

The Phase 3 implementation is locally testable with `MemoryStore` and production-wired for Atlas. Real Atlas evidence is captured in the Phase 3.2 audit addendum; no unverified measurement is presented as a transaction result.

## Phase 3.1 audit decisions

- **High-value approval:** Removed the MCP `highValueExplicitConfirmation` input entirely. A client assertion cannot establish an additional approval capability; the only accepted capability is a short-lived REST-issued nonce bound to user, confirmation, and cart version. This preserves the exact eight-tool MCP surface.
- **Mongo runtime:** Added a write-through/hydrated Mongo adapter and an atomic checkout transaction. Memory remains the explicit local-test adapter. The code is integrated, but real transaction and concurrency behavior remains unverified until a transaction-capable Mongo deployment is available.
- **Search parity:** Search results are filtered through the authenticated profile policy before presentation, while caller-supplied exclusions remain additional constraints.

## Phase 4 implementation decisions

- **Provider abstraction:** Use an OpenAI-compatible HTTP provider interface with environment-only credentials, plus a deterministic rule-based provider selected by default when no key is available. This keeps the local gate executable without falsely claiming real-agent evidence.
- **Agent authority:** Genie plans and narrates, but every catalogue/cart/order operation goes through a real authenticated MCP SDK client. Tool results are authoritative for prices, totals, availability, ETA, and order status.
- **Conversation isolation:** Store conversations by generated conversation ID and authenticated user ID. A mismatched user receives `CONVERSATION_NOT_FOUND`; conversation state is not shared across users.
- **Confirmation state:** Agent preview stores the confirmation ID. Above ₹2,000, the first explicit user confirmation calls MCP `place_order` with `stage=approve`, and a second explicit confirmation commits with the server nonce.
- **Chat transport:** Use SSE for ordered tool-start/tool-result/assistant/done events. Hidden model reasoning, bearer tokens, secrets, and raw provider prompts are not sent to the frontend.

## Phase 4.1 free Gemini integration decisions

- **Primary provider:** Select Google Gemini `gemini-3.5-flash-lite` as the default real provider because official model/pricing documentation describes it as cost-efficient for agentic tasks and lists free-of-charge standard input/output. Free quota is account/project-specific and must be verified in the owner’s AI Studio account; no paid billing is enabled.
- **Transport:** Use Gemini native REST `generateContent` function calling while retaining the existing provider abstraction. Native transport keeps the mandatory tool declarations explicit.
- **No fallback:** `LLM_PROVIDER=gemini` fails startup when the key/model is missing or placeholder-valued. It never silently switches to the deterministic mock provider.
- **Resilience and accounting:** Retry only 429/5xx responses up to three attempts, honor capped `Retry-After`, map exhaustion to a truthful rate-limit error, and emit provider/model/input/output/total token usage when returned. Tool context is limited to bounded turns and sanitized/truncated external text.
- **Privacy:** Send only the current request and a bounded, redacted conversation subset; redact email, phone, and bearer-token patterns before external transmission. Identity, prices, safety, confirmation, and order state remain server-side.
- **Deferred verification:** Model discovery, real function-call smoke testing, multi-turn ordering, quota measurement, and the 40-intent evaluation remain pending until the owner privately configures the key.
- **Smoke correction:** Real Gemini output is normalized at the server boundary for contract vocabulary (`vegetarian` → `veg`) and low-value checkout stage selection. This preserves backend authority without trusting model wording or weakening confirmation checks.

## Phase 5 product experience decisions

- **Frontend surface:** Keep the existing React/Vite app and add a single responsive authenticated workspace with five focused areas: Genie, Discover, Cart, Orders, and Profile. This keeps the demo legible and avoids adding a paid UI dependency.
- **Recommendations:** Derive lightweight preference memory from authenticated order history and current profile constraints. Historical cuisine can influence ranking, but cannot override current diet/allergen policy. No separate memory model is introduced before the deadline.
- **Conversation persistence:** Add a Mongo `conversations` collection with user-scoped indexes and adapter hydration. Memory mode remains process-local for deterministic tests. Tradeoff: this persists current conversation state without introducing a second service.
- **Tracking:** Use authenticated SSE polling of the authoritative order record. The UI shows the documented lifecycle only; it does not invent GPS or driver data. Reconnection can re-fetch the current order but no event replay log is claimed.
- **Atlas verification:** The owner corrected the changed IP allowlist entry; the targeted Phase 5.1 Atlas run now passes 19/19 assertions. TLS remains enabled.

## Phase 6 evaluation and relevance decisions

- **Search query contract:** Add one optional `query` field to the existing `search_restaurants` REST/MCP input rather than adding a ninth MCP tool. The shared search module normalizes spelling/plurals and ranks only dish name, restaurant name, and cuisine fields; untrusted descriptions are excluded from matching.
- **Constraint authority:** Gemini may propose arguments, but the current user turn and authenticated profile deterministically override city, diet, budget, and allergen constraints before the MCP call. A missing current-turn keyword removes stale model query text instead of reusing the previous dish.
- **No-match behavior:** Clear `lastSearch` and state that no safe match was found. Do not recommend an unrelated prior dish. This directly fixes the observed “biriyani” to stale Idli Sambar failure.
- **Evaluation separation:** Deterministic 40-intent evaluation and real Gemini pilot reports are separate files. Real mode refuses mock fallback and broad execution is quota-gated because account-specific free quota is not exposed by the API.
## Phase 6.1 decisions

- Keep the original 40-intent definitions unchanged. Three real failures remain documented as truthful no-match outcomes because Delhi and Pune have no Biryani records; changing the expected intent would manufacture a pass.
- Use a shared evaluator budget file and process lock rather than relying on operator discipline. This prevents concurrent runs from bypassing the 250-request cap while preserving exact request-attempt evidence.
- Handle genuinely ambiguous phrases in the application before Gemini tool planning. This is safer and cheaper than allowing a model to select `view_cart` or an arbitrary search for “something nice” or context-free “make it two.”
## Phase 7.0 deployment decisions

- Select Render Free Web Service for the first public deployment candidate because it supports the existing Node/Express process, public HTTPS/TLS, Git-based deploys, dynamic ports and long-lived HTTP/SSE/MCP handling under one origin. Vercel Functions are not selected for the combined service because their Hobby duration cap is unsuitable for this long-running server; Fly.io is not selected under the strict zero-budget/card constraint.
- Keep MongoDB Atlas external and persistent. Do not use Render local storage or a second database service. Shared Render outbound CIDRs require explicit owner approval before Atlas changes.
- Add production fail-closed checks and same-service SPA serving without changing the eight-tool MCP contract or provider safety boundary.

## Phase 7.2.2 public acceptance decision

- **MCP cart persistence:** `add_to_cart` must await the shared persistence hook before returning success. The public Mongo deployment proved why: preview reads the current process state, while atomic checkout revalidates Mongo state. Returning early created a false-success/stale-checkout boundary. The fix preserves the eight-tool contract and adds regression coverage; trusting in-memory state was rejected.
- **Render Atlas access:** use only the owner-approved Oregon shared CIDRs `74.220.48.0/24` and `74.220.56.0/24`; keep TLS and credentials unchanged. Dedicated egress was rejected because it violates the zero-budget constraint.

## 2026-12-26 — Phase 8 reliability

- **Cart mutation contract:** extend only `add_to_cart` with an optional operation discriminant instead of adding MCP tools. This preserves evaluator compatibility while allowing remove, quantity, replace and clear actions to share deterministic safety and persistence.
- **Lifecycle simulator:** derive due stages from `createdAt` and apply conditional persistence transitions. This survives restarts and avoids manual status mutation; a simple in-memory timer alone was rejected because it loses authoritative state.
- **Provider context:** provide only cart item names/IDs/quantities and last-search ID/city to Gemini. This improves follow-up tool selection while minimizing personal data transmission; raw credentials, tokens and hidden reasoning remain excluded.
-
## 2026-12-26 — Phase 10 language and product repair

- Use bounded edit-distance matching only for dish/cuisine terms and stop-word cleanup. Diet, allergens, budgets, quantities and confirmations remain deterministic.
- Persist a bounded structured result set with IDs, prices and display order so follow-ups use authoritative results rather than stale single-item state.
- A remove request with quantity decrements units; omission retains legacy whole-line removal, preserving all eight MCP tools.
- Hide raw restaurant descriptions in customer cards because catalogue text is untrusted and may contain prompt injection.
-
## 2026-12-26 — Phase 10.1 final acceptance decisions

- Discover cart replacement requires an explicit UI choice and a server-side `replaceCart` flag. Automatic replacement was rejected because it could silently discard a user’s cart.
- Profile coordinates more than 50 km from the selected city are treated as stale. The city center is used as a transparent reference; no travel distance is fabricated.
- Fresh order-history questions reuse the existing authenticated `track_order` tool with optional order ID and latest-owned-order lookup rather than adding a ninth tool.

## 2026-12-26 — Phase 11 public continuity

- Persist the selected comparison entity (`selectedDishId` and reason) so “add it” resolves the actual cheapest/explicit result rather than guessing from the first search result; model output remains non-authoritative.
- Use authenticated `GET /api/conversations/latest` for Mongo-backed remount/refresh hydration, filtered by user ID; client-only state was rejected because navigation made persisted conversations appear to disappear.
- Preserve structured MCP error messages at the Genie boundary while keeping backend validation authoritative.
- Publish Phase 11 only through the dataset-excluded clone; public `d6324fe` is verified Live. Broad scenarios and deferred voice/Telugu/token-streaming/group-ordering work remain unclaimed.

## 2026-12-26 — Phase 11.1 catalogue evidence

- Keep deterministic and real-Gemini catalogue results separate. Deterministic execution covers safety/state paths but is not evidence of model intelligence.
- Require observable tool calls and persisted state in the reusable runner; HTTP success or plausible prose alone cannot pass a customer scenario.
- Preserve failed real scenarios and setup/context limitations instead of adding phrase-specific branches. Current evidence is 50 unique real rows, not all 150.
- Keep the ten-second Gemini interval and 250-attempt hard budget. Recorded total is 161 attempts at INR 0.

## 2026-12-26 — Phase 12A forensic audit decision

- Treat INDEPENDENT_AGENT_AUDIT.md as a diagnosis, not an implementation milestone. The live trace demonstrated that additional keyword patches would not address missing typed constraints, stable result-set references, and compound-action semantics.
- Preserve the Commerce API, authentication, Mongo persistence, safety policy, dataset identifiers and eight-tool MCP contract during the next repair. Replace only the conversational orchestration/reference-resolution layer after owner review.
- Do not use the existing 94%/47-of-50 result as acceptance evidence for multi-turn entity correctness until evaluator assertions verify exact dish IDs, restaurant IDs, quantities, totals and post-mutation state.

## 2026-12-26 — Phase 12B orchestration decision

- Keep semantic understanding and reference resolution in a typed backend orchestration layer. Provider plans remain advisory; MCP and Commerce API validation remain authoritative.
- Store result-set provenance and active constraints in conversation state so positions, ranking, exact price/rating, alternatives and corrections resolve against known entities rather than flattened prose or first-result fallbacks.
- Synchronize the planning snapshot from the authoritative cart before every turn. This supports externally changed carts without granting the model authority over cart state.
- Permit `replace` across restaurants only for a single selected cart line. The MCP operation remains atomic and rejects all other multi-restaurant mutations.
- Separate evaluator setup evidence from target-turn evidence and fail exact-state inconsistencies. Real-provider measurements remain unavailable until the real run is executed.
## 2026-12-26 — Phase 12C real acceptance decision

- Treat the real Gemini evidence as a release gate, not as a cosmetic smoke test. The provider correctly proposed useful semantic queries on several turns, but deterministic orchestration replaced them with residual prose on unseen requests.
- Keep the targeted negation and price-bound corrections because they address demonstrated safety/semantic risks and have assertion coverage.
- Do not deploy. A future repair must reduce provider-plan overrides through a structured semantic contract or confidence/validation boundary; more keyword additions are not an acceptable architectural response.
## 2026-12-26 — Phase 12D semantic boundary decision

- Gemini interprets language into `SemanticIntent`; backend validation, profile safety, entity resolution, MCP execution and checkout authorization remain deterministic and authoritative.
- Controlled structured-provider injection is test-only evidence, not a production fallback. Real Gemini acceptance is still required.
- The old regex planner is detached from `GenieAgent.handle()` but remains cleanup debt; no further regex exceptions are authorized.
## 2026-12-26 — Phase 12E release decision

- A single real Gemini probe is sufficient to establish quota availability; do not retry repeatedly.
- Real acceptance has zero tolerance for unauthorized mutations. The observed negated-add mutation blocks deployment even though deterministic tests pass after the correction.
- Raw customer text is the correct input for deterministic negation safety; language normalization must not transform safety keywords before enforcement.
## 2026-12-26 — final recovery release decision

- Do not deploy while real open-ended recommendation and comparison requests still produce incorrect structured intents.
- Keep the verified transaction/safety correction and report the semantic failures rather than adding phrase-specific routing.
# 2026-12-26 â€” exact customer conversation findings

- Preserve prior result sets for compare/select actions instead of accepting arbitrary provider query text.
- Add structured `comparisonMode: cheaper`; the executor requires a strictly lower catalogue price than the selected/cart dish.
- Cart and preview responses render authoritative item lines, quantities and prices.

# 2026-12-26 — targeted acceptance decisions

- Treat the active conversational budget as a mutation guard when quantity changes would project above it; reject before MCP and preserve cart state.
- A refusal invalidates pending checkout confirmation; a later placement request requires a fresh preview.
- Strict cheaper comparison excludes the selected dish and requires candidate price `<` selected price while retaining prior result constraints.
- No deployment was attempted because the local checkout has no configured Git remote for the existing Render/GitHub release path.

# 2026-12-26 — final correction/publication decision

- Deduplicate displayed comparisons by dish ID; restaurant-level grouping is only retained for the legacy “other restaurant” presentation path.
- After refusal, invalidate confirmation and route a later placement request to a fresh server-authoritative preview.
- Use deterministic representative SVG data URIs for the timeboxed image enhancement; do not imply photographic authenticity or third-party licensing.
- Publish to GitHub using the clean release workflow; do not claim Render deployment until its served asset/revision changes.

# 2026-12-26 - production acceptance and handoff decision

- Treat public HTTP, health, real-Gemini SSE and authenticated MCP checks as live evidence; retain local MongoDB replay as the complete 14-turn evidence.
- Do not claim public order placement, tracking-after-placement or cancellation because those were not rerun in the final timebox.
- Use the verdict READY TO SUBMIT WITH DOCUMENTED LIMITATIONS and provide exact transcript/evidence and interview documents.

# 2026-12-26 - supplied grounding repair blocked

- Applied the independent repair package exactly after a clean compatibility check; no independent AI redesign was introduced.
- Do not weaken the failing regression. The phrase "pick the cheaper one" is a tie-break, but `genie.ts:968` classifies it as a cheaper-alternative request and `genie.ts:1290` requires a comparison target.
- Stop before real-provider acceptance and deployment until the supplied implementation or its regression test is corrected by an authorized follow-up.

# 2026-12-26 - basic search gate blocked by Atlas

- After the tie-break fix and 57/57 automated pass, start the real updated backend only in MongoDB/Gemini mode.
- Atlas TLS failed during `MongoPersistenceAdapter.connect`; do not switch to memory, weaken TLS, or claim the 12 search cases were tested.

# Final correction decisions — 2026-12-26

- Restaurant identity is now an independent semantic constraint and is sent to MCP as `restaurantName`; MCP resolves it against authoritative restaurant records. Catalogue IDs remain backend-owned.
- A stale `cancel` plan is never executable unless the latest customer message explicitly authorizes cancellation. A recoverable food request becomes a safe read-only search; otherwise the agent clarifies.
- Cart target resolution checks structured named references, authoritative displayed metadata, and cart fragments before the single-item fallback. Ambiguous references still clarify.
- Mutation prohibitions are separate from information requests: a negated cart mutation no longer suppresses a valid search.
- Response formatters now include restaurant, line price/total, dietary classification, listed allergens, and order total from authoritative results.
