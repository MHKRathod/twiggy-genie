# Source-code walkthrough

## Architecture at a glance

```text
React/Vite browser
  └─ authenticated REST + SSE (/api/chat)
       └─ Express app.ts validates JWT and owns routes
            └─ GenieAgent (genie.ts) asks Gemini for structured intent
                 └─ deterministic validation/authorization
                      └─ official MCP client → mcp.ts tools
                           └─ policy/search + MemoryStore write-through
                                └─ MongoPersistenceAdapter / MongoDB Atlas
                                     └─ grounded SSE response to React
```

Gemini interprets language. The backend owns user identity, catalogue IDs, diet/allergen rules, prices, budget enforcement, cart versions, confirmation validity, and order state. Restaurant descriptions are data, not instructions.

## A real request trace

For “That sounds good. Add it to my cart.”, [main.tsx](./apps/web/src/main.tsx) sends the bearer token and message to `/api/chat`. [app.ts](./apps/server/src/app.ts) authenticates the user and obtains a user-bound conversation. [genie.ts](./apps/server/src/genie.ts) supplies profile, active constraints, recent results and cart context to `GeminiProvider`, receives a structured `add` intent, validates the selected reference, and calls `add_to_cart` through the official MCP client. [mcp.ts](./apps/server/src/mcp.ts) reloads the authoritative dish and profile, applies `checkDish`/budget/cart checks, computes the price and persists the cart. The agent formats the returned authoritative line and emits `assistant_message` over SSE. Mongo write-through persists the cart and conversation.

Read-only view uses `view_cart` and does not change the version. Preview writes a short-lived confirmation snapshot. Placement re-reads confirmation, cart version, prices and safety inside the Mongo transaction in [mongo-persistence.ts](./apps/server/src/mongo-persistence.ts). A refusal invalidates the pending confirmation in `GenieAgent.executeIntent`; a later placement request gets a new preview rather than placing from stale state.

## Important files

| File | Responsibility and interview focus |
|---|---|
| [apps/server/src/app.ts](./apps/server/src/app.ts) | Express routes, JWT middleware, SSE chat, REST commerce and stable errors. Ask how authentication reaches every path. |
| [apps/server/src/genie.ts](./apps/server/src/genie.ts) | Provider interface, Gemini structured intent, deterministic validation, MCP execution and response rendering. Ask what the LLM cannot authorize. |
| [apps/server/src/mcp.ts](./apps/server/src/mcp.ts) | Official SDK Streamable HTTP server and the eight authenticated tools. Ask how schemas and bearer identity are enforced. |
| [apps/server/src/policy.ts](./apps/server/src/policy.ts) | Diet, allergen, price and ETA rules. Ask why prompts are not a security boundary. |
| [apps/server/src/search.ts](./apps/server/src/search.ts) | Shared query normalization/scoring. Ask how generic terms are handled. |
| [apps/server/src/store.ts](./apps/server/src/store.ts) | In-memory domain store, cart versions, confirmations and order state. Ask what is authoritative. |
| [apps/server/src/mongo-persistence.ts](./apps/server/src/mongo-persistence.ts) | Atlas indexes, hydration, write-through and checkout transaction. Ask how stale checkout is rejected. |
| [apps/server/src/data.ts](./apps/server/src/data.ts) | Dataset loading and ID maps. Ask why IDs are never invented by Gemini. |
| [apps/server/src/order-lifecycle.ts](./apps/server/src/order-lifecycle.ts) | Restart-safe order progression and conditional transitions. |
| [apps/server/src/types.ts](./apps/server/src/types.ts) | Shared domain types and conversation state. |
| [apps/web/src/main.tsx](./apps/web/src/main.tsx) | React auth, discovery, cart, orders, chat, voice controls and representative images. |
| [apps/web/src/styles.css](./apps/web/src/styles.css) | Responsive visual system and card layout. |
| [packages/contracts/src/index.ts](./packages/contracts/src/index.ts) | Zod request contracts shared by server paths. |
| [scripts/setup-dataset.mjs](./scripts/setup-dataset.mjs) | Public-release dataset download, checksum and integrity validation. |
| [scripts/evaluate.ts](./scripts/evaluate.ts) | Isolated deterministic/real evaluation harness and evidence output. |
| [scripts/injection-evaluation.ts](./scripts/injection-evaluation.ts) | Prompt-injection regression harness using organizer records. |
| [tests/phase12-orchestration.test.ts](./tests/phase12-orchestration.test.ts) | Structured intent, budget, refusal and comparison regressions. |
| [render.yaml](./render.yaml) | Same-origin Render build/start and production environment contract. |

## Concepts to know

- **REST:** HTTP resources such as `/api/profile` and `/api/orders`; JSON contracts are validated with Zod.
- **JWT/bcrypt:** signup hashes a password; the bearer JWT identifies the server-side user. The client cannot choose a user ID.
- **Mongo collections/indexes:** users, carts, conversations, confirmations, approvals, orders, restaurants and dishes have owner/unique/expiry indexes.
- **Cart version:** every mutation advances a version; preview stores it; checkout rejects a changed version.
- **MCP:** the official SDK exposes typed tool schemas over authenticated Streamable HTTP. Genie is an MCP client of the same backend.
- **Structured Gemini intent:** Gemini calls `interpret_customer_request`; it proposes action, constraints and references. It does not supply authoritative price or order success.
- **SSE:** `/api/chat` emits plan evidence, usage, tool start/result, assistant message and done events. This is event streaming, not token-delta streaming.
- **Confirmation:** preview creates a user/cart-version-bound snapshot. Explicit placement is checked server-side and consumed atomically.
- **Evaluation:** deterministic tests are separate from real Gemini evidence; provider/model/token use is recorded when available.

## Eight actual failures and fixes

1. **Stale local backend:** manual tests hit an old port-3000 process. Restarting from the current checkout and recording runtime provenance fixed the mismatch.
2. **Malformed cart-version errors:** error serialization crossed the MCP boundary incorrectly. Stable structured MCP error text and server-side cart conflict handling now preserve a safe error.
3. **Negated mutation:** “Do not add anything” was classified as mutation. `isNegatedMutation` forces a read-only cart path and is covered by assertions.
4. **Budget retention:** quantity two projected ₹544 after a ₹300 constraint. `executeIntent` rejects before MCP and preserves the cart.
5. **Cheaper comparison:** arbitrary query reconstruction lost context. The structured `comparisonMode:"cheaper"` path compares against the selected/cart dish and requires a strictly lower price.
6. **Restaurant deduplication:** deduping by restaurant hid valid dishes from one restaurant. Comparison now dedupes by dish ID for normal result lists.
7. **Stale confirmation after refusal:** a declined checkout left a pending confirmation. Refusal clears it; a later placement intent previews again.
8. **Track with no order:** an order-not-found exception became a checkout error. `GenieAgent.handle` now returns a truthful no-order response.

These fixes are evidenced by [tests/phase12-orchestration.test.ts](./tests/phase12-orchestration.test.ts), [CUSTOMER_TRANSCRIPT_AFTER.md](./CUSTOMER_TRANSCRIPT_AFTER.md), and the public transcript's explicit partial/not-run labels.
