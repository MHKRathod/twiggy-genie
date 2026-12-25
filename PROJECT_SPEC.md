# Twiggy Genie Project Specification

## Objective

Build a reliable, secure application that lets users order food from an AI assistant over MCP. The system has one Commerce API, one authenticated remote Streamable HTTP MCP server, and a Genie web application sharing the same business and safety rules.

## Scoring and priorities

Core scoring: auth/data 10, Commerce API 15, MCP 20, agent 20, guardrails 15, evals 10, engineering 10. Bonus features can add up to 30 but the score is capped at 100. Mandatory live functionality takes priority over bonus work.

## Acceptance requirements

- **M1 Auth/profile:** signup, login, secure password hashing, profile address/city/diet/allergens/default budget, diets veg/jain/eggetarian/nonveg, and strict per-user isolation.
- **M2 Commerce:** seed original dataset IDs; search/filter restaurants and dishes; calculate ETA as preparation time plus distance travel time; support menus, quantity-safe carts, orders, closed-restaurant rejection, lifecycle `PLACED -> ACCEPTED -> PREPARING -> OUT_FOR_DELIVERY -> DELIVERED`, cancellation rules, and restart-safe tracking.
- **M3 MCP:** authenticated `/mcp` Streamable HTTP endpoint using the official TypeScript SDK with typed schemas and tools `search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, and `cancel_order`. Confirmation IDs must be user-bound, snapshot/version-bound, expiring, single-use, invalidated by cart changes, and atomically checked at checkout.
- **M4 Genie:** natural language, multi-turn context, quantity changes, replacements, focused clarification, cart preview, explicit confirmation, graceful no-match/conflict/tool-error handling, and no fabricated success.
- **M5 Guardrails:** backend-enforced allergen/diet/Jain/budget checks, explicit-budget precedence, additional confirmation above INR 2,000, prompt-injection resistance, input validation, authoritative prices, shared rules across all entry points, and cross-user/replay protection.
- **M6 Evals:** at least 25 supplied intents end to end, target all 40, reproducible assertions, task success/violations/tool calls/latency/cost, honest unavailable measurements, failure causes and regression results, and separate deterministic tests from real LLM evaluation.
- **Eval contract:** unauthenticated `POST /api/eval/token` accepts valid diet/allergens/city/budget and returns `{ "token": "..." }` for a fresh isolated user without exposing existing data.
- **Engineering:** TypeScript, React/Vite, Tailwind, Node/Express, MongoDB Atlas, official MCP SDK, Zod, configurable LLM provider, JWT/password hashing, Vitest, README, architecture, tests, reproducible deployment, `.env.example`, safe logs, ADRs, health checks, rollback/recovery, and early live verification.

## UX and bonus scope

The UI must expose conversation, streaming/tool trace, recommendations, safety data, cart totals, budget/ETA, explicit confirmation, order timeline, and truthful loading/error/empty states. Good-to-have items are streaming, trace, preference memory, and live tracking. Consider voice, Hinglish, group orders, and contextual recommendations only after mandatory gates are stable.

## Phase 1 boundary

Phase 1 produces requirements, dataset analysis, architecture, threat model, deployment plan, evaluation plan, and execution documentation. It does not implement the application or deploy it.

