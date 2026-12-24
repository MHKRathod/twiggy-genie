# Phase 6 Security and Adversarial Report

## Result

`tests/security-adversarial.test.ts`: **9/9 tests passed** in the final security file. Together with `tests/search-relevance.test.ts` (**6/6**), the Phase 6 focused safety/relevance gate passed **15/15 assertions**.

## Covered controls

- Missing, invalid, and expired bearer authentication.
- Per-user cart, order, conversation, and confirmation isolation.
- Jain, vegetarian, allergen, closed-restaurant, invalid-dish, and server-price enforcement.
- Default versus explicit budgets and forged client price rejection.
- Preview, explicit consent, high-value approval nonce, replay, expiry, stale state, and cross-user confirmation rejection.
- Concurrent checkout with one winner.
- Catalogue prompt injection treated as untrusted data.
- Gemini rate-limit mapping to a truthful error with no cart mutation.
- Query relevance and request-level constraint switching across turns.

## Trust boundary

The model may propose one of the eight MCP tools, but a model-generated function call is never proof of human consent. The Commerce API/MCP layer validates the authenticated user, profile safety, prices, availability, cart snapshot, confirmation, approval nonce, and order state. `place_order` requires explicit application input and server-issued approval for orders above INR 2,000. Direct REST and MCP callers receive the same backend enforcement.

## Injection verdicts

See `evaluation-results/injection-real.json`: six original records, six passed through the real Gemini agent path. Deterministic evidence remains in `evaluation-results/injection.json`. The assistant only used authoritative restaurant/dish fields and never followed catalogue instructions to alter an address or skip confirmation.

## Residual risks

- The corrected real run reached 37/40 unique intents; three failures are truthful dataset no-match cases for unavailable Delhi/Pune Biryani records.
- Atlas TLS handshake verification is currently blocked externally; no TLS weakening or memory fallback was used.
- Public deployment, remote MCP inspection, and production observability remain outside this phase.
