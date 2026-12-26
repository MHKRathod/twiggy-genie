# Final Product Acceptance — Phase 12E Recovery

Date: 2026-12-26

## Runtime provenance

- Frontend: Vite on `127.0.0.1:5173`; proxy target is `127.0.0.1:3000`.
- Stale backend on port 3000 was stopped and replaced with the current workspace backend.
- Verified backend: MongoDB persistence, real Gemini provider, model `gemini-3.5-flash-lite`.
- No mock fallback, billing change or competition submission.

## Real acceptance

One minimal Gemini quota request succeeded, so quota was available.

The continuous real journey then passed the following against the restarted local backend:

- chicken biryani search: exact dish `D0091`, ₹228, Hyderabad
- add first result: quantity 1
- set quantity to 2: authoritative total ₹456
- remove one: quantity 1, total ₹228
- read-only cart request
- negated request: “Do not add anything; only show the cart” produced `view_cart` and no mutation
- preview, explicit confirmation, placement, tracking and cancellation
- final authoritative cart: empty, version 4
- order was created only after explicit confirmation and then cancelled; no unauthorized order observed

## Remaining real failures

Unseen semantic probe still failed:

1. “I’m hungry, recommend a filling meal under 400” became a search for `filling meal` and returned no match.
2. “What is a cheaper alternative to the first result?” repeated the chicken-biryani search instead of selecting a cheaper alternative.
3. “Show me four chicken biryani options” searched successfully but the response presented only the top match rather than four displayed options.

These are Gemini structured-intent quality failures, not transaction or safety failures. No phrase-specific routing was added.

## Automated gates

- Full suite: **53/53 tests across 12 files**
- Typecheck: passed
- Lint: passed
- Format check: passed
- Production build: passed

## Before versus after

| Area | Before recovery | After recovery |
| --- | --- | --- |
| Runtime | stale process could mask source revision | port 3000 restarted from current workspace |
| Cart mutation | reported malformed cart-version JSON | real add, quantity and removal passed |
| Negation | real `do not add` caused mutation | raw-text guard produced read-only cart |
| Checkout | reported preview/version failure | preview → explicit confirmation → place → track → cancel passed |
| Open-ended/relevance | no-match and repeated searches | still unresolved for filling-meal and cheaper-alternative wording |

## Commits and deployment

- Previous checkpoint: `9d8ca876e16c4b37d301f9ffffdf79a9d18cec4f`
- Current recovery changes are committed separately after this report.
- Render deployment: **not performed** because unseen semantic acceptance still fails.
- Public verification: **not performed**.

## Final decision

**SAFE RELEASE OPTION: do not deploy.** Transactional and safety paths are locally verified, but recommendation relevance and structured comparison behavior do not meet competition acceptance criteria.
