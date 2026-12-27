# Beginner Walkthrough Guide

## Phase 9 bonus foundations

### Voice without a paid API

`apps/web/src/main.tsx` uses the browser's Web Speech APIs. The microphone result is inserted into the normal composer so the user can edit it before sending. Speech output is opt-in and can be stopped. This design means voice recognition is never treated as consent, and unsupported browsers can continue with text chat.

### Hinglish planning

`normalizeHinglish` in `apps/server/src/genie.ts` translates a bounded set of common Hindi/Hinglish food-commerce terms into planning vocabulary. The original message is still stored, and the resulting plan must still pass the same authenticated MCP tools and backend policy. Interview question: why not let a translated model response decide safety? Because language normalization helps intent recognition, but only the server can decide identity, diet, allergens, prices and confirmation.

### Time-aware suggestions

`GET /api/suggestions` computes breakfast, lunch, evening-snack or dinner from the requested/browser timezone and returns only actual safe menu records. It falls back to `Asia/Kolkata` when the timezone is invalid. Weather was deliberately deferred because a free, reliable, credential-free integration was not verified.

### Deferred scope

Group ordering is not implemented: secure expiring invitations, participant isolation and shared checkout need a dedicated threat model. Genuine token streaming is also not claimed; current SSE complete assistant messages and tool-progress events are truthful and safe.

Interview questions: How does voice avoid accidental checkout? Which data source powers suggestions? Why is group ordering deferred? What is the difference between a complete SSE message and token streaming?

## One-minute explanation

Twiggy Genie is a chat interface backed by a single Commerce service. Genie calls the authenticated MCP tools. The tools call the same server-side policy and data layer used by direct API requests, so an unsafe request cannot become safe merely by taking a different route.

## Core flow

1. User authenticates and profile defaults are loaded.
2. Search filters restaurants/dishes by city, diet, allergens, budget, rating, and ETA.
3. Cart mutations recompute authoritative prices and increment a cart version.
4. `preview_order` returns the exact snapshot and a short-lived confirmation ID.
5. Genie asks for explicit confirmation; backend revalidates safety, availability, version, and confirmation atomically.
6. The order transitions through the documented lifecycle and can be tracked.

## Likely questions

- **Why is the prompt not the security boundary?** Catalogue text is untrusted and direct API/MCP callers bypass prompts, so backend policy is shared and deterministic.
- **How do you stop replay?** Confirmation records are user-bound, snapshot/version-bound, expiring, and consumed atomically with checkout.
- **How do you prevent price tampering?** The server loads dish prices by ID and computes totals; client prices are ignored.
- **How do you handle Jain?** Require `jain_friendly` and fail closed when metadata is ambiguous.
- **How is ETA computed?** `prep_minutes` plus documented travel time from restaurant coordinates to stored user address coordinates; city-only input is not treated as precise distance.
- **How do you test the agent?** Deterministic backend assertions are separate from real provider-backed end-to-end intent runs, with tool calls, latency, cost, and failures recorded honestly.
- **Why one service initially?** It minimizes deployment and consistency risk while preserving separate API, MCP, and UI boundaries.

## Continuity practice

At each implementation milestone, the engineer records what actually passed in `PROGRESS.md`, decisions and tradeoffs in `DECISIONS.md`, requirement status in `REQUIREMENTS_MATRIX.md`, new module explanations here, chronological changes in `CHANGELOG.md`, and the consolidated continuation state in `HANDOFF.md`. This prevents a future assistant from confusing plans with verified implementation.

## Phase 2 modules

- `apps/server/src/data.ts` loads the supplied JSON files and rejects unexpected counts or orphan dish references.
- `apps/server/src/policy.ts` performs deterministic diet, Jain, allergen, budget, Haversine ETA, and server-side pricing decisions.
- `apps/server/src/store.ts` is the local test persistence adapter with user, cart, confirmation, approval, and order isolation.
- `apps/server/src/app.ts` exposes authenticated REST endpoints and uses the shared policy for every cart and checkout operation.
- `apps/server/src/mongo-persistence.ts` provides Atlas connection, indexes, and idempotent restaurant/dish seed operations; it is not yet wired into the app without credentials.
- `apps/web/src/main.tsx` is the initial React/Tailwind foundation; the conversational UI is pending.

Interview questions: Why is `MemoryStore` used locally? How does a cart version invalidate a preview? Why can an LLM never decide allergen safety? What additional proof is needed above INR 2,000? Which evidence is local-only versus verified against MongoDB Atlas?

## Phase 3 modules

- `apps/server/src/mcp.ts` creates an official SDK `McpServer`, registers the eight mandatory tools, validates typed input, and delegates safety-sensitive operations to the same policy/cart/order primitives as REST.
- `apps/server/src/server.ts` mounts authenticated Streamable HTTP at `/mcp` and fails closed if production persistence is requested without a ready Mongo runtime.
- `tests/mcp.test.ts` uses the official SDK client against a real local HTTP listener to verify initialization, exact tool discovery, bearer isolation, and allergen rejection.

Interview questions: Why is `/mcp` stateless? How is authentication reapplied to each MCP request? Why is there no `approve_order` tool? How does `place_order` preserve the above-₹2,000 confirmation requirement with only eight mandatory tools? What evidence is still missing for Atlas transactions and MCP Inspector?

## Phase 3.1 audit corrections

- The audit found that MCP accepted a client-provided high-value confirmation boolean. This was unsafe because a tool caller could self-assert the extra approval stage.
- The fix removes that input. Above INR 2,000, the server requires a short-lived approval nonce issued by the separate REST approval action and bound to the user, confirmation, and cart version.
- Search now applies the authenticated profile safety policy before returning recommendations, and MCP applies the same ETA filter as REST.
- Mongo production mode now hydrates domain state and uses a transaction-backed checkout path. Local tests still use `MemoryStore`; real Atlas transaction and concurrency evidence is not claimed.

Interview questions: How was the bypass reproduced? Why is a boolean not an approval capability? Which state is atomically consumed in Mongo? Which checks remain unverified without a real database?

## Phase 4 Genie modules

## Phase 4.1 Gemini provider module

- `GeminiProvider` in `apps/server/src/genie.ts` sends a minimal native Gemini `generateContent` request with exact tool declarations, then converts a returned function call into the existing agent plan.
- The provider retries bounded transient failures, reports rate limits truthfully, forwards returned token counts as usage events, and refuses to start when `LLM_PROVIDER=gemini` has no real key.
- The ignored `.env` line `LLM_API_KEY=PASTE_GEMINI_API_KEY_HERE` is the only place the owner should paste the key. Never put it in chat, source, or documentation.

Interview questions: Why use native Gemini REST instead of assuming OpenAI compatibility? What does free tier mean if quotas are account-specific? How do you prove the mock was not used? What information is redacted before transmission? Why does Gemini never decide whether a dish is safe or whether an order is authorized?

## Phase 5 product experience

- `apps/web/src/main.tsx` is a real authenticated product workspace, not a mock dashboard. Each screen reads or mutates the existing Commerce API; restaurant cards and prices come from the supplied dataset.
- `GET /api/recommendations` ranks safe open dishes using persisted order history and the current profile. Current allergen/diet rules run first, so memory cannot make an unsafe dish eligible.
- `GET /api/orders/:orderId/stream` emits the current backend order state to the authenticated owner. The timeline deliberately shows lifecycle states only and never invents driver GPS.
- `MongoPersistenceAdapter` now stores and hydrates conversation snapshots. Memory mode remains the deterministic test adapter.

Interview questions: Why use a separate Discover screen if Genie exists? How do cart controls invalidate confirmation? How is order SSE authorized? What does the UI do when the API returns a 409 budget conflict? What is persisted in Mongo, and what remains local in memory mode? Why is a complete assistant SSE message not the same as token streaming?

- `apps/server/src/genie.ts` is the agent loop. It converts a user turn into a bounded plan, creates an official MCP client, calls one of the eight tools, interprets only the authoritative result, and emits a safe response.
- `POST /api/chat` in `apps/server/src/app.ts` authenticates the user and streams readable SSE events. It does not expose hidden reasoning or credentials.
- `apps/server/src/store.ts` keeps user-bound conversation state for the local/runtime process. The conversation ID alone is not sufficient to access another user’s state.
- `apps/web/src/main.tsx` provides signup/login, a chat surface, SSE message rendering, a confirm action, and readable tool activity.
- `tests/genie.test.ts` starts a real HTTP server and verifies search → add → preview → explicit placement through the real MCP client, plus cross-user isolation.

Interview questions: Why does Genie call MCP instead of private functions? What happens when a tool fails? How is confirmation different from a model saying “yes”? Which results are authoritative? Why is the mock provider not real-agent evidence? Where would a provider API key be configured?
## Phase 6 evaluation and relevance hardening

- `apps/server/src/search.ts` is the shared relevance layer. It normalizes `biriyani`/`biryani`, singular/plural terms, and scores dish/restaurant/cuisine names without reading prompt-injection descriptions as instructions.
- `GenieAgent` applies current-turn constraints and the authenticated profile city before calling MCP. If a search has no safe result, it clears the previous recommendation so an old dish cannot be added accidentally.
- `scripts/evaluate.ts` runs all supplied intents with isolated evaluator users. Deterministic and real Gemini modes produce separate JSON reports; `--ids` and `--limit` support controlled batches.
- `scripts/injection-evaluation.ts` exercises R023, R041, R058, R096, R111, and R118 from the original dataset and records whether address, cart, or order state changed.

Interview questions: Why is query extraction deterministic even with Gemini? Why are restaurant descriptions excluded from matching? What does 39/40 deterministic success mean when the one failure has no matching Pune Biryani record? Why was the 25-real-intent gate stopped before quota evidence?
## Phase 6.1 walkthrough

The evaluator now persists after every intent and shares a request-attempt budget across processes. `apps/server/src/gemini-budget.ts` gates only evaluation-mode Gemini traffic, while `GenieAgent.safeClarification` handles requests that lack enough information to choose a safe tool. Interview question: why not let the model decide? Because ambiguity is a safety and relevance boundary; deterministic clarification prevents arbitrary cart inspection or stale recommendations and consumes no model request.
## Phase 7.0 deployment walkthrough

The production server is a single Node process. It serves the compiled React files and keeps `/api`, `/health` and `/mcp` routed to Express. `render.yaml` supplies non-secret defaults, while secrets remain in the hosting provider's environment manager. Interview question: why not allow memory mode in production? Because MongoDB is the authoritative persistence layer and silently using process-local memory would lose users, carts and conversations on restart.

## Phase 7.2.2 public acceptance walkthrough

`apps/server/src/mcp.ts` now awaits `store.persistence.persistCart` after a successful MCP cart mutation. This matters because the preview response can be produced from the process cache, but MongoDB atomic checkout independently validates the cart snapshot. The public deployment exposed this difference as `STALE_CONFIRMATION`; the regression test proves the persistence hook runs before the MCP tool returns.

Interview questions: Why does checkout re-read MongoDB instead of trusting the model/tool response? How can a successful cart response become stale? Why is awaiting persistence safer than adding a retry at checkout? What evidence proves the public Gemini flow used the real provider rather than the deterministic provider?

## Phase 8 additions

`add_to_cart` is still one MCP tool, but its optional `operation` field lets the authenticated server handle `add`, `remove`, `set_quantity`, `replace` and `clear`. The tool clones the authoritative cart, validates the target dish and profile constraints, recalculates server prices and budget, persists the versioned result, and only then returns.

`order-lifecycle.ts` is a small simulator worker. It computes how many demonstration stages are due from the order creation timestamp, then uses Mongo conditional transitions so two workers or a cancelled order cannot produce an invalid progression. On restart it catches up from persisted timestamps rather than inventing driver/GPS data.

Interview questions: Why preserve eight tools instead of adding remove/replace tools? How does the server distinguish add quantity from set quantity? Why is `createdAt` safer than a process-local counter after restart? What personal data is intentionally excluded from Gemini context?
-
## Phase 10 repair walkthrough

The search module tolerates small catalog term typos while safety words remain deterministic. Genie stores a bounded list of latest safe results with IDs and prices, so “show the cheapest” uses actual prior results. The eight-tool MCP surface is unchanged; remove-with-quantity decrements a line and omission preserves whole-line removal. Discover uses the authenticated profile and does not render raw catalogue descriptions.

Interview questions: Why is fuzzy matching not used for allergens? How are model prices prevented from becoming authoritative? How does an old MCP client retain compatible removal behavior?
-
## Phase 10.1 final acceptance walkthrough

Discover reads the authenticated cart after every mutation, so minus/current/plus controls and the sidebar count reflect the same server-authoritative state. If a new dish belongs to another restaurant, the user must explicitly choose whether to replace the cart; the server still recomputes safety, prices and budget.

ETA uses the user’s coordinates only when they are consistent with the selected city. Stale coordinates are ignored in favor of the city reference. A fresh “where is my order?” request uses the authenticated latest order through the existing tracking tool without exposing another user’s history.

Interview questions: Why is cart replacement explicit? How is a stale address detected? Why can `track_order` safely omit an order ID? What proves the browser sidebar and Discover use the same cart?

## Phase 11 conversational continuity

Genie stores ordered search results plus the latest selected comparison result. When a customer asks for the cheapest option, the selected dish ID is persisted; a follow-up such as “add it” is authorized against that ID and verified through the MCP cart result.

`GET /api/conversations/latest` is authenticated and user-filtered. The React chat loads that snapshot whenever Genie mounts, including after switching to Cart and back or refreshing the browser. MongoDB stores the conversation, while the backend remains authoritative for identity and commerce state.

## Phase 11.1 catalogue runner

## Phase 12A forensic audit walkthrough

The audit found that a valid safe dish ID is not necessarily the dish the customer requested. After a broad budget search, lastSearch.dishId pointed to D0079 Paneer Biryani; the next explicit chicken/price/rating request inherited that ID because no typed constraint resolver invalidated stale context. The MCP server correctly recomputed INR 286 and enforced safety, but it could not detect the semantic mismatch.

The recommended repair is a focused orchestration rewrite: typed constraints, immutable grouped result sets with restaurant identity, explicit entity resolution, and transactional multi-step action plans. The commerce safety boundary remains authoritative.

`scripts/customer-catalogue-evaluate.ts` reads the existing matrix. Deterministic mode builds the in-memory app and uses the HTTP/SSE boundary; real mode uses `/api/eval/token` and the configured Gemini provider. Each row records tools, arguments, turns, latency, assistant/error text and cart/conversation state, then writes a resumable checkpoint.

Interview questions: Why are deterministic passes not real-AI evidence? What proves an action changed state? Why are 100 real rows still unexecuted? How does the ten-second request gate protect the free quota? Why should a safe no-order response remain visible as failure evidence?

Interview questions: Why is generated text insufficient for references? How does the selected dish survive a refresh? How is another user’s conversation excluded? Why should structured MCP error messages be preserved instead of replaced with one generic failure?
## Phase 12B orchestration walkthrough

`AgentConstraints` is the typed interpretation of the current customer turn. It carries explicit and inherited constraints such as city, alternatives, budget, exact rating, ranking and quantity. `ConversationResult` preserves the dish and restaurant identity that came from the authoritative search response. `orchestrateTurn` uses those structures to resolve “the second one”, “cheapest”, corrections and exact replacement targets before any mutation is sent to MCP.

The key interview question is why a safe dish can still be wrong: safety validates whether a dish is allowed, while orchestration validates whether it is the dish the customer requested. Another question is why replacement is a single MCP operation: it prevents a successful remove followed by a failed add from silently destroying the cart. The evaluator now separates setup from target turns and checks state arithmetic instead of accepting generic prose or cart existence alone.
## Phase 12C real-provider lesson

The real trace is an important interview example: Gemini proposed `masala dosa`, while the deterministic layer produced `mood masala dosa`; Gemini proposed `chicken`, while the deterministic layer produced `chicken priced between`. The backend remained safe and did not invent a mutation, but the customer experience degraded to a no-match. This demonstrates why semantic validation should operate on structured intent fields instead of replacing model intent with residual regex text.
## Phase 12D structured intent lesson

Gemini supplies an intent object rather than residual query text. `executeIntent` validates it and resolves references from authoritative state before MCP. Controlled fixtures prove the boundary; only a fresh real-provider journey can prove model quality.
## Phase 12E release lesson

The real acceptance run found a safety issue that deterministic provider fixtures did not expose: normalization changed “do not” before negation enforcement. Safety-critical language must be checked against raw text, and a single unauthorized mutation blocks release even when the full deterministic suite passes.
# 2026-12-26 walkthrough note

- `GenieAgent.executeIntent` validates structured Gemini intents, resolves prior catalogue results, enforces strictly-cheaper comparisons, and uses MCP state for cart/preview narration.
- The exact customer acceptance report documents the remaining semantic limitations and why deployment is blocked.

# 2026-12-26 targeted fixes

- `executeIntent` protects the cart from over-budget quantity changes and invalidates stale confirmation after refusal.
- `renderComparison` uses the selected dish as the strict cheaper reference, while response formatting lists authoritative recommendation and cart items.

# Final correction walkthrough — 2026-12-26

- `SemanticIntent.constraints.restaurant` preserves restaurant identity independently of food terms.
- `searchPlan()` forwards the restaurant name; `search_restaurants` applies the authenticated catalogue filter.
- The executor validates the latest message before allowing cancellation and keeps information-only searches executable when mutation language is negated.
- Named cart changes use structured references plus authoritative cart/search metadata; unresolved or ambiguous targets are rejected safely.
- Customer-visible cart, dish-detail and tracking responses are assembled from MCP results, not model claims.
