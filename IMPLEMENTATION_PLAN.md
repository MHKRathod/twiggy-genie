# Implementation Plan

## Critical path and gates

1. **Foundation (Gate A):** TypeScript monorepo, environment validation, database connection, migrations/seed, structured errors, health endpoint, and test harness.
2. **Commerce and safety (Gate B):** auth/profile, normalized safety policy, restaurant/menu search, cart versioning, ETA, atomic order state, and unit/integration tests.
3. **MCP (Gate C):** official SDK, `/mcp`, bearer auth, schemas, eight tools, confirmation state machine, and MCP Inspector/real-client test.
4. **Genie (Gate D):** conversation state, shared tool adapter, clarification/preview/explicit confirmation policy, failures, and trace.
5. **UI (Gate E):** responsive React interface, cart, safety/budget/ETA cards, status timeline, streaming if stable.
6. **Evaluation (Gate F):** deterministic suite, real provider-backed runs for at least 25 and target 40, measurements, fixes, and regression reruns.
7. **Deployment (Gate G):** frontend/backend/MCP public HTTPS, database, eval-token endpoint, health checks, rollback runbook, and live smoke tests.
8. **Polish (Gate H):** only after core stability: trace improvements, memory, SSE tracking, then highest-value low-risk bonus.

## Priority rule

If time is constrained, defer voice, group orders, weather/time recommendations, and nonessential visual polish. Never defer backend guardrails, MCP interoperability, confirmation safety, eval reruns, or live deployment verification.

## Smallest complete vertical slice

Implement this before broad search polish, streaming, memory, or bonus features:

1. Create/login a user with city, address coordinates, diet, allergens, and default budget.
2. Search one safe open restaurant and retrieve its menu through the Commerce service.
3. Add one verified dish to a per-user cart; recompute price and constraints server-side.
4. Preview the exact cart and create an expiring confirmation bound to user and cart version.
5. Require explicit confirmation in Genie, then atomically place one order.
6. Track the order through the authenticated user-scoped endpoint.

Acceptance tests: profile isolation; safe restaurant/menu result; allergen/diet rejection; closed-store rejection; authoritative price; cart version increment; preview expiry; stale preview after mutation; explicit confirmation rejection; successful placement; duplicate/concurrent placement yields at most one order; cross-user track rejection; and real MCP initialize/discovery/tool invocation for this same slice. This slice can proceed locally with seeded fixtures and an in-memory repository interface, but final production evidence must use MongoDB Atlas and the real MCP endpoint.

## Credential-independent work

Without Atlas, hosting, or LLM credentials, implement and test Zod contracts, pure policy, Haversine ETA, repository interfaces, seed validation, auth boundary tests with test keys, cart/confirmation/order state machines, API handlers against a disposable test repository, MCP schemas, and a deterministic fake transport. Do not call that a production or end-to-end evaluation. Atlas transactions, public HTTPS, real MCP Inspector, and real-agent metrics require the corresponding credentials.

## Phase completion evidence

Each gate requires passing automated tests, a reproducible command, and a short entry in `PROGRESS.md`. A gate is not complete because code exists; it is complete only when its acceptance evidence exists.

