# Beginner Walkthrough Guide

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

