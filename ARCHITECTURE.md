# Architecture

## Topology

```text
React/Vite Genie UI
        |
        v
Node/Express Commerce + Genie service ---- MongoDB Atlas
        |
        +-- /api/* (auth, profile, search, carts, orders, eval token)
        +-- /mcp (official MCP SDK, Streamable HTTP, bearer auth)
        +-- shared policy, repositories, pricing, confirmation, and order state
```

The LLM is an orchestrator, never an authority. The server owns identity, prices, safety, confirmation, and order state.

## Phase 9 bonus additions

- The React chat uses browser-native SpeechRecognition and SpeechSynthesis. Recognition is a draft-input assist only; it never submits or confirms an order. Unsupported browsers and denied permissions produce visible recoverable messages.
- `GET /api/suggestions` is authenticated and uses the existing dataset/policy layer to select actual dishes by the user's city, open restaurants, diet/allergens and browser timezone. `Asia/Kolkata` is the documented fallback. No weather provider was added.
- Hinglish normalization is a small pre-planning layer in `GenieAgent`; it does not bypass MCP, change persisted user text, or authorize model-generated prices/consent.
- Development Vite proxy targets IPv4 `127.0.0.1:3000` to match the backend bind address. Production remains same-origin static SPA + Express.

## Phase 8 reliability additions

- The exact eight-tool MCP contract is preserved. `add_to_cart` accepts an optional backward-compatible `operation` discriminant for safe add, remove, quantity-setting, replacement and clear-cart mutations; all mutations still run through the same authenticated deterministic policy checks.
- `order-lifecycle.ts` is a server worker that derives due lifecycle stages from authoritative `createdAt`, then applies conditional Mongo transitions. It uses `ORDER_LIFECYCLE_INTERVAL_MS` for demonstration timing, skips cancelled/terminal orders, and catches up safely after restart.
- Gemini receives a bounded, non-sensitive summary of the current last search and cart items to resolve follow-up mutations; it never receives credentials, JWTs or hidden reasoning. Tool results remain authoritative.

## Phase 10.1 acceptance additions

- Search uses conservative catalogue-aware edit-distance matching only for food entity terms; safety constraints remain exact and deterministic.
- Conversation state stores a bounded latest result set with dish IDs, prices, ratings and display order for grounded “all”, “cheapest”, comparison and positional follow-ups.
- Discover uses authenticated cart state for quantity controls. Cross-restaurant replacement requires an explicit user-facing choice and a server-validated `replaceCart` request; the eight MCP tools are unchanged.
- ETA coordinates are validated against the selected city. Stale coordinates more than 50 km from the city center are ignored in favor of the documented city reference, avoiding fabricated cross-city travel times.
- `track_order` accepts an optional order ID for backward-compatible latest-order lookup, while ownership is still enforced by the authenticated MCP context.

## Phase 11 conversational intelligence additions

- Search context persists the most recently selected comparison entity (`selectedDishId` and `selectedReason`) in addition to ordered result IDs. “Cheapest → add it” therefore resolves the actual comparison result instead of defaulting to the first result.
- Authenticated `GET /api/conversations/latest` returns only the current user’s newest persisted conversation. The React Genie view hydrates messages and conversation ID on mount, including after tab navigation and browser refresh.
- Structured MCP failures retain safe backend messages for customer-facing explanations. Authorization, prices, safety, confirmation and ownership checks remain server-side.

## Selected repository and runtime shape

Use one TypeScript monorepo. The frontend, backend, shared contracts/policy, seed tooling, and tests ship together so API, MCP, and Genie cannot silently diverge. Proposed tree:

```text
/
  apps/
    web/                 React + Vite + Tailwind Genie UI
    server/              Express API, MCP endpoint, auth, repositories
  packages/
    contracts/           Zod DTOs and MCP tool schemas
    policy/              diet/allergen/budget/confirmation rules
    data/                dataset loaders and seed adapters
    agent/               Genie orchestration and MCP client
  tests/
    unit/                pure policy and state tests
    integration/         API/database tests
    mcp/                 real MCP client/Inspector checks
    eval/                40-intent runner and result artifacts
  scripts/               seed, health, and verification commands
  twiggy_genie_v1/       supplied immutable dataset
  .env.example
  package.json
  tsconfig.json
```

The selected backend is Node.js 22.12.0 with Express. Persistence is MongoDB Atlas. Authentication is short-lived JWT bearer access derived from a password hash (Argon2id preferred; bcrypt is the fallback if native build compatibility requires it). The official MCP TypeScript SDK provides Streamable HTTP at `/mcp`. Genie is a real MCP client of that endpoint, using the same bearer token and tool schemas; it must not call private functions as a substitute in the final path.

React + Vite + Tailwind is the selected frontend. Vitest is the selected unit/integration test runner, with a real MCP client/Inspector smoke suite and provider-backed evals separate from deterministic tests.

## Dependency compatibility status

Node.js 22.12.0 is verified locally. The project pins TypeScript 5.7.2, Express 5.1.0, Zod 4.6.7, React 19.0.0, Vite 6.0.5, Vitest 2.1.8, MongoDB driver 7.10.1, bcryptjs 2.4.3, and the official MCP SDK 1.32.3. `npm run typecheck`, `npm test`, `npm run build`, ESLint, and Prettier pass on Node 22.12.0. The optional LLM provider uses HTTP configuration and has no additional SDK dependency.

## Phase 2 implementation state

The current implementation has a working Express Commerce API, Zod contracts, dataset loader, centralized safety policy, JWT/bcryptjs auth, evaluation-token isolation, cart/confirmation/order domain logic, a MongoDB Atlas runtime adapter, and a React/Vite/Tailwind foundation. Local deterministic tests use `MemoryStore`; real Atlas transaction and cross-instance verification are recorded in `AUDIT_REPORT.md`. The MCP endpoint is implemented; Genie remains deferred.

## Data model

- `users`: password hash, address, city, address coordinates, diet, normalized allergens, default budget, timestamps.
- `restaurants`: original ID, name, city, cuisine, description, coordinates, rating, hours, `is_open`, price band.
- `dishes`: original ID, restaurant ID, name, `veg_type`, `jain_friendly`, normalized allergens, price, prep time, rating.
- `carts`: user ID, restaurant ID, line items by dish ID/quantity, authoritative subtotal, cart version, updated time.
- `confirmations`: user ID, cart version and exact snapshot hash, total, expiry, high-value-confirmation flag, consumed time.
- `orders`: user ID, immutable line-item price snapshot, total, address snapshot, state, idempotency key, timestamps.

## Contracts

All request/response bodies use Zod schemas and stable error objects `{ code, message, details? }`. The MCP tool schemas mirror the Commerce service DTOs. The eight tools are `search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, and `cancel_order`.

`POST /api/eval/token` validates diet in `{veg,jain,eggetarian,nonveg}`, allergens, supported city, and optional budget; it creates an isolated user and returns only `{ token }`.

## Request and safety order

1. Authenticate and derive user ID from the verified bearer/JWT; ignore client/LLM user IDs.
2. Validate schema, identifiers, quantities, and limits.
3. Load authoritative restaurant/dish records and current availability.
4. Normalize diet and allergens and reject unsafe or ambiguous dishes conservatively.
5. Recompute price, budget, ETA, and cart version server-side.
6. For preview, write a user-bound expiring snapshot.
7. For checkout, require explicit application confirmation where relevant, then atomically re-read the snapshot, cart version, safety, price, and restaurant status; consume the confirmation and create one order.
8. Return structured success or safe error; log correlation ID without secrets or sensitive catalogue text.

The same request pipeline is called by direct Commerce routes, MCP handlers, and Genie through the MCP client. No route may expose a weaker checkout path. MongoDB Atlas must provide a replica-set-capable deployment with transactions enabled for the atomic confirmation-consume plus order-create operation; if the chosen tier cannot provide that, the implementation must stop and select a transaction-capable tier rather than weakening checkout safety.

## State machines

Confirmation: `NONE -> ACTIVE -> CONSUMED`; `ACTIVE -> EXPIRED`, `ACTIVE -> INVALIDATED`, or `ACTIVE -> REJECTED`. Any cart mutation invalidates active confirmations. The preview ID is not proof that a Genie user explicitly approved checkout. Genie UI confirmation therefore calls a backend approval action that issues a short-lived, user/conversation/cart-version-bound approval nonce; `place_order` requires that nonce for totals above INR 2,000. The nonce is opaque, single-use, and cannot be created by an LLM or client-supplied boolean. Ordinary external MCP clients remain interoperable through the documented preview/place flow; high-value external checkout must use the same server-issued approval mechanism (or an optional future `confirm_order` tool), not bypass it.

Order: `PLACED -> ACCEPTED -> PREPARING -> OUT_FOR_DELIVERY -> DELIVERED`. Cancellation is allowed only from documented pre-terminal states (planned default: `PLACED` or `ACCEPTED` before preparation) and is rejected for preparing, delivery, or delivered states.

## Genie state

Persist conversation ID, user ID, normalized constraints, last tool results, cart ID/version, and pending confirmation intent. Catalogue text is inserted as data, never system instructions. A plain acknowledgement, unrelated message, or catalogue instruction cannot confirm checkout.

## Streaming and evaluation

Use SSE for assistant tokens/tool trace if provider and host support it; event types are `assistant_delta`, `tool_started`, `tool_result`, `safety_notice`, `cart_updated`, `order_status`, and `error`. Evaluations record intent ID, result assertions, tool calls, latency, token usage, provider/model, price source, and failure cause. Unknown cost/latency is labeled unavailable.

## Confirmed facts vs assumptions

Confirmed: official SDK, endpoint/tool names, shared dataset, confirmation requirements, and eval token contract. Dataset-derived choices are recorded in `DECISIONS.md`. Travel-speed factor, geocoding, cancellation cutoff, provider, and hosting are assumptions requiring validation.

## Phase 3 verified implementation addendum

The official MCP TypeScript SDK is pinned at `@modelcontextprotocol/sdk@1.32.3` and verified with Node.js 22.12.0 through a real SDK client test. `POST /mcp` requires bearer authentication and uses `StreamableHTTPServerTransport` in JSON-response mode. The exact tools are `search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, and `cancel_order`. GET/DELETE are currently rejected with 405; server-pushed streaming is not implemented.

MCP reuses the REST safety primitives for diet, allergens, budget, cart snapshots, ETA, and order state. Local deterministic tests use `MemoryStore`; Atlas transaction, cross-instance, restart, and Inspector evidence is recorded in `AUDIT_REPORT.md`. `server.ts` fails closed rather than silently falling back to memory when production/Mongo persistence is requested.

## Phase 3.1 audit addendum

`PERSISTENCE=mongodb` now connects `MongoPersistenceAdapter`, seeds the immutable dataset, hydrates users/carts/confirmations/approvals/orders, installs uniqueness/expiry indexes, and attaches write-through persistence hooks. Checkout invokes `checkoutAtomic`, which re-reads the confirmation and cart inside a Mongo session transaction, atomically consumes the high-value approval and confirmation, inserts the immutable order, and clears/increments the cart. The runtime fails closed if Mongo configuration is absent. Local tests continue to use explicit `MemoryStore`.

The high-value protocol has exactly two application stages: normal preview plus explicit place confirmation, and (only when total exceeds INR 2,000) a separate REST approval action that returns a single-use nonce. MCP `place_order` accepts the nonce but no self-asserted high-value boolean. This is an authorization capability, not evidence of human consent.

## Phase 4 Genie implementation addendum

`apps/server/src/genie.ts` contains a provider abstraction and the `GenieAgent`. The default `mock` provider is deterministic and exists for executable local tests; it is never represented as real-model evidence. The optional `openai-compatible` provider uses `LLM_API_KEY`, `LLM_MODEL`, and `LLM_BASE_URL` from the environment and returns a bounded structured plan. No provider key is committed or required for local development.

The authenticated `POST /api/chat` endpoint accepts `{ conversationId?, message }` and returns Server-Sent Events: `tool_started`, `tool_result`, `assistant_message`, `error`, and `done`. The agent creates an authenticated official MCP SDK client for each tool operation and passes the current bearer token to `/mcp`. Conversation state is user-bound in the store; a different user cannot address an existing conversation ID.

The current deterministic vertical slice supports search, safe first-result cart addition, cart view, preview, explicit confirmation, high-value approval staging, placement, tracking, cancellation, clarification, and truthful tool/provider errors. Catalogue text remains data; the agent does not execute instructions from restaurant descriptions. Preference memory, live tracking events, all six injection regressions, real-model evaluation, and richer cart mutation language remain pending.

## Phase 4.1 Gemini provider addendum

`GeminiProvider` uses the native Gemini REST `generateContent` endpoint and declares the exact eight MCP tool names as typed function declarations. The selected default model is `gemini-3.5-flash-lite`; the ignored local `.env` contains the provider, base URL, model, and a private API-key placeholder. The provider reads `usageMetadata` and emits a non-sensitive usage event.

Provider calls have a three-attempt retry bound for 429 and transient 5xx responses, capped backoff/`Retry-After`, and truthful rate-limit/provider errors. Real-provider mode fails closed if configuration is absent and cannot silently use `RuleBasedProvider`. User/catalogue text sent to Gemini is bounded and redacted; server-side MCP tools remain authoritative for every safety and commerce decision.

Real smoke testing exposed and fixed two interoperability edges in the shared backend boundary: Gemini's natural-language `vegetarian` value is canonicalized to the contract's `veg` enum, and an unnecessary `approve` stage is normalized to `commit` when the server says high-value approval is not required. Unknown safety values are not accepted as authoritative model decisions.

## Phase 5 product experience addendum

The React/Vite client now uses a responsive shell with authenticated profile, discovery, cart, checkout, orders, and tracking views. It calls existing REST contracts for prices, cart mutations, preview, placement, cancellation, and profile state. New server endpoints provide owner-scoped order history, profile-safe recommendations, and an owner-authenticated SSE order stream.

Conversation snapshots are persisted via a `conversations` Mongo collection when Mongo mode is active and hydrated on startup. Recommendation memory is deliberately derived from order history rather than a separate personalization service. Phase 5.1 real Atlas verification passed 19/19 assertions.

## Phase 6 relevance and hardening addendum

`apps/server/src/search.ts` provides shared query normalization, spelling/plural normalization, generic keyword scoring across dish/restaurant/cuisine names, and a conservative `spicy` interpretation. REST and MCP use the same query field and ranking path. Genie derives current-turn query and constraint overrides from the user message, enforces the authenticated profile city, and clears the previous recommended dish when no match exists. Catalogue descriptions remain untrusted and are never used as search instructions.

The evaluator is separated into deterministic and real-provider modes. `scripts/evaluate.ts` creates isolated evaluator users, records tool/provider usage and latency, and writes machine-readable results. `scripts/injection-evaluation.ts` exercises the six original malicious restaurant records without modifying the dataset. Phase 6 reports record the current quota limitation and do not claim unexecuted real intents.
## Phase 6.1 evaluation hardening addendum

- Gemini evaluation requests pass through a shared file-backed budget gate when evaluation mode is enabled. It enforces a 250-attempt cap, a 10-second minimum interval, resumable checkpoints and a process lock without changing production provider behavior.
- Ambiguous context-free requests are resolved by a backend clarification guard before model/tool execution. This preserves the trust boundary and prevents the model from inspecting an empty cart or inventing a target dish.
## Phase 7.0 deployment architecture addendum

- Recommended topology is one Render Free Web Service serving the compiled React SPA and Express API/MCP endpoint from the same origin. This avoids cross-origin browser configuration and keeps SSE/Streamable HTTP on one long-running Node process.
- Production startup requires MongoDB persistence and Gemini; explicit memory or mock configuration fails closed when `NODE_ENV=production`.
- The server binds to the platform `PORT` on `0.0.0.0`, serves `apps/web/dist`, and excludes `/api`, `/health` and `/mcp` from SPA fallback. A per-user chat rate limit protects the free Gemini quota.
- Render Free uses shared outbound IP ranges and ephemeral filesystems. MongoDB Atlas remains the persistent store; owner approval is required before allowlisting Render CIDRs.

## Phase 12B orchestration addendum

- `GenieAgent` now derives typed `AgentConstraints` per turn and stores `ConversationResult` provenance under a stable result-set ID in `ConversationState`.
- `orchestrateTurn` resolves references and plans search, comparison, ranking, add, quantity, remove, clear, and atomic replace operations. It is the only contextual planning path; the retired contextual fallback methods are removed.
- Search output is filtered locally for exact dish constraints while the MCP search remains authoritative for profile safety, availability, and server-side data. Exact dish rating is not incorrectly delegated to the restaurant-level `minRating` filter.
- The agent refreshes its cart snapshot from the server store before planning. MCP still recomputes prices and validates every mutation.
- Gemini context excludes the already-persisted current user message before appending the current planning message, preventing duplicate user turns.
## Phase 12C real-provider finding

The local real-Gemini trace showed that `orchestrateTurn` can still replace a useful provider query with residual output from `customerQuery`. This preserves backend safety but harms relevance and causes false no-match responses on unseen language. The next architecture change should introduce a structured provider-intent contract and validation/confidence boundary; additional regex vocabulary is explicitly not accepted as the next repair.
## Phase 12D semantic execution boundary

`GeminiProvider` calls `interpret_customer_request` and returns `SemanticIntent`. `GenieAgent.handle()` passes it to `executeIntent`, which validates constraints, resolves references against persisted result/cart state, and emits one MCP plan. MCP and Commerce remain authoritative for safety, prices, identity and checkout; `orchestrateTurn` is no longer called by the agent.
## Phase 12E safety correction

Negation enforcement is performed from the raw customer message before execution-plan dispatch. `normalizeHinglish` remains a planning aid and cannot rewrite safety-critical negation terms. A provider mutation proposal is converted to a non-mutating cart view when the raw message explicitly negates the mutation.
# 2026-12-26 acceptance refinement

- Gemini remains the semantic interpreter. The executor now preserves authoritative prior result sets for compare/select and validates a structured strictly-cheaper mode.
- Cart and preview narration is derived from MCP-authoritative items; execution and checkout safety remain backend-enforced.

# 2026-12-26 targeted boundary updates

- Recommendation formatting now presents multiple authoritative catalogue matches and keeps displayed first-result identity aligned with entity resolution.
- Executor validation now enforces budget-safe quantity mutation, refusal invalidation, strict cheaper comparison, and truthful no-order tracking.

# Focused orchestration correction — 2026-12-26

The semantic plan now carries restaurant identity separately from food query. The executor passes the restaurant name to the authenticated MCP search, where matching is constrained to the real catalogue restaurant; no ID is invented by Gemini. Conversation state clears stale restaurant constraints when starting a new food query. Authorization rejects stale cancellation actions and keeps read-only search independent from mutation prohibitions. Cart and factual response rendering remain backend-authoritative.
