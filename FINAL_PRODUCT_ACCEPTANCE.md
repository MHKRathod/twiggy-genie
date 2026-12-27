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

## Historical pre-targeted replay (superseded by final transcript files)

The following table records the exact required conversation against local MongoDB persistence and real Gemini. The after-repair replay was run after restarting the backend from the current workspace; the final query-preservation refinement was then typechecked and covered by the automated suite, but its real replay is marked NOT RUN where applicable.

| Test | Exact customer message | Expected behavior | Actual behavior before repair | Actual behavior after repair | Status | Root cause | Source files changed | Authoritative state verification |
|---:|---|---|---|---|---|---|---|---|
| 1 | I'm really hungry but don't know what to eat. Can you suggest something tasty and filling under 400? | Relevant filling recommendations under ₹400 | Returned paneer biryani as top match for an open-ended request | Still returns paneer as top match; safe ₹400 search, but relevance is insufficient | PARTIAL | Dataset/profile-safe search has no semantic filling/ranking signal | [genie.ts](./apps/server/src/genie.ts) | Tool args city Hyderabad, diet nonveg, maxPrice 400; cart version 0 |
| 2 | Actually, I feel like having chicken biryani or a chicken combo within that budget. | Chicken options retaining Hyderabad and ₹400 | Passed | Passed; chicken query and 3 safe results | PASS | None observed | [genie.ts](./apps/server/src/genie.ts) | Search args include chicken query, Hyderabad, nonveg, maxPrice 400; cart empty |
| 3 | Show me the best four options with their restaurant names, prices and ratings. | Up to four actual options with details | Returned 3 available options | Returned the same 3 actual options; no fourth result existed | PARTIAL | Only 3 matching catalogue results; response does not explicitly explain availability limit | [genie.ts](./apps/server/src/genie.ts) | No tool; previous result set contained 3 chicken dishes |
| 4 | Let's reduce my budget to 300. Which one has the best rating? If two have the same rating, choose the cheaper one. | Retain chicken, max ₹300, rating desc/price asc | Clarification and no selection | Selected Urban Express 28, D0695, ₹272, rating 4.8 | PASS | Earlier run used stale backend process | [genie.ts](./apps/server/src/genie.ts) | Structured plan select/maxPrice 300/highest_rated/tieBreak cheapest; selectedDishId D0695 |
| 5 | That sounds good. Add it to my cart. | Add exact selected dish | Added wrong fallback D0091 in stale run | Added D0695 exactly, quantity 1 | PASS | Stale process hid current source behavior | [genie.ts](./apps/server/src/genie.ts) | Mongo cart D0695, quantity 1, unit price ₹272, total ₹272 |
| 6 | Make it two. | Set selected quantity to 2 or explain budget failure | Set D0091 to 2 | Set D0695 to 2, total ₹544 | PASS | None observed | [genie.ts](./apps/server/src/genie.ts) | MCP set_quantity D0695 quantity 2; authoritative total ₹544 |
| 7 | Actually, one is enough. | Set quantity to 1 | Passed transactionally | Passed transactionally | PASS | None observed | [genie.ts](./apps/server/src/genie.ts) | MCP set_quantity D0695 quantity 1; total ₹272 |
| 8 | Do not add anything; only show the cart. | Read-only cart, no mutation | Earlier run could mutate | Lists D0695 quantity 1 and total ₹272; view_cart only | PASS | Raw-text negation guard was required | [genie.ts](./apps/server/src/genie.ts) | Cart version unchanged; only view_cart event |
| 9 | Can you find something similar but cheaper? Don't change my cart yet. | Strictly cheaper relevant alternative, cart unchanged | Generic comparison clarification | Strict cheaper-mode validation now rejects non-cheaper candidates; latest real replay reported no cheaper match before final query-preservation refinement | PARTIAL | Gemini supplied an arbitrary comparison query that filtered prior results | [genie.ts](./apps/server/src/genie.ts) | Cart remained D0695 quantity 1, total ₹272; no mutation |
| 10 | Bhai, cart mein kya hai aur total kitna hai? | Hinglish cart items, quantities and total | Only total | Lists item, quantity and total | PASS | Response formatter discarded item lines | [genie.ts](./apps/server/src/genie.ts) | view_cart; D0695 ×1; total ₹272 |
| 11 | Show me the final order summary before I decide. | Full preview, no order | Only preview total | Full item line and total; confirmation requested | PASS | Preview formatter discarded item lines | [genie.ts](./apps/server/src/genie.ts) | preview_order; confirmation created; cart unchanged |
| 12 | No, I'm not ready to order yet. | Refusal respected; no order | No order, weak clarification | No order; response was clarification rather than a clear refusal acknowledgement | PARTIAL | Gemini produced clarify instead of a refusal-specific information response | [genie.ts](./apps/server/src/genie.ts) | No place_order; cart remained unchanged |
| 13 | Okay, place the order now. | Place only if valid current confirmation | Passed in baseline | Placed with explicit confirmation and current confirmation ID | PASS | None observed | [genie.ts](./apps/server/src/genie.ts) | Order PLACED for D0695 ×1 at ₹272; cart emptied/version advanced |
| 14 | Where is my order now? | Track actual order or truthfully report none | Passed in baseline | Tracked actual placed order with ETA | PASS | None observed | [genie.ts](./apps/server/src/genie.ts) | track_order used owned order ID; status PLACED and item D0695 |
# Final targeted correction — five customer issues

Final real-Gemini replay completed locally on the same 14-turn conversation after the targeted fixes. Full verbatim evidence is in [CUSTOMER_TRANSCRIPT_BEFORE.md](./CUSTOMER_TRANSCRIPT_BEFORE.md), [CUSTOMER_TRANSCRIPT_AFTER.md](./CUSTOMER_TRANSCRIPT_AFTER.md), and [CUSTOMER_STATE_EVIDENCE.json](./CUSTOMER_STATE_EVIDENCE.json).

| Issue | Before | After | Verdict |
|---|---|---|---|
| Open-ended recommendation | One Paneer Biryani top match | Four factual varied catalogue recommendations with price/rating and no invented nutrition claims | PASS |
| Requested four options | Three shown without explaining the shortfall | Three actual options shown with “only 3 matching options, not 4” | PASS |
| ₹300 quantity budget | Quantity 2 silently produced ₹544 | Mutation rejected before MCP; cart stayed quantity 1/version 1 | PASS |
| Cheaper alternative | Generic clarification/no alternative | D0091 Royal Corner 4, ₹228, rating 4.6 returned; cart unchanged | PASS |
| Refusal acknowledgement | Total-only response | Natural refusal acknowledgement; confirmation invalidated; later placement blocked pending fresh preview | PASS |

## Final verification

- Real provider: Gemini `gemini-3.5-flash-lite`; no mock fallback; local MongoDB persistence.
- Exact same conversation ID was used throughout the final 14-turn replay.
- Full suite: **55/55 tests passed across 12 files**.
- Typecheck: passed. Lint: passed. Production build: passed.
- Latest implementation includes the active budget quantity guard, recommendation ordering, result-count disclosure, strict cheaper comparison, and refusal/track response handling.
- Render deployment was not performed in this milestone because the repository policy requires explicit project-owner deployment approval and the final public smoke gate was not run from the committed build.

# Final minor corrections and image enhancement — 2026-12-26

## Acceptance corrections

- Comparison now deduplicates by **dish ID**, not restaurant ID. Distinct dishes from the same restaurant remain valid and follow-up comparisons use the same stored result set that was displayed.
- A post-refusal `Okay, place the order now` request now calls `preview_order` and returns a fresh itemized preview. It never uses an invalidated confirmation or places an order.
- Targeted regression coverage was added to [phase12-orchestration.test.ts](./tests/phase12-orchestration.test.ts).
- Local gates: **56/56 tests**, typecheck, lint and production build passed.

## Image enhancement coverage

- Restaurant representative images: **120 unique deterministic assignments**, keyed by restaurant ID; duplicate assignments **0**.
- Dish representative images: **3,000 unique deterministic assignments**, keyed by dish ID; duplicate assignments **0**.
- Image load failures: **0 by deterministic data-URI construction**; a browser-wide 120-card load sweep was not run.
- Format: generated SVG data URIs, lazy-loaded with `loading="lazy"` and `decoding="async"`; no paid API, external URL, or random refresh source.
- Licensing/attribution: no third-party photographs used. Images are clearly labeled “Representative … image” and are not claimed to be actual restaurant photographs.
- Dish safety: vegetarian/Jain dishes receive their own ID-stable representative imagery and are never assigned chicken imagery.

## Publication and deployment

- GitHub publication: **PASS**, public `main` at `4a0564b36a4f3709bd23892d35e6b18e4279aee6`.
- Render health/frontend: **PASS**, HTTP 200 and MongoDB 120/3,000; the current public root serves `/assets/index-BAy5wNkr.js`.
- New revision public smoke: **PARTIALLY VERIFIED** through public root, health, eval-token, real Gemini SSE and MCP checks; dashboard inspection and complete public order lifecycle were not performed.

## Final production acceptance and interview handoff update — 2026-12-26

The public service was rechecked after the previous report. It now serves HTTP 200 at the root with `/assets/index-BAy5wNkr.js`; `/health` returned MongoDB persistence and the expected 120/3,000 dataset counts. A fresh public evaluation token was issued. A public SSE request reported real Gemini `gemini-3.5-flash-lite`, and authenticated MCP initialization returned HTTP 200; an unauthenticated MCP request returned HTTP 401.

The exact public customer replay used one conversation ID and reached turns 1–13. Turns 3 and 9 were **PARTIAL** because Gemini selected a search action instead of the corrected comparison path on this public run. The complete 14-turn real-Gemini/MongoDB replay remains verified locally in [CUSTOMER_TRANSCRIPT_AFTER.md](./CUSTOMER_TRANSCRIPT_AFTER.md) and [CUSTOMER_STATE_EVIDENCE.json](./CUSTOMER_STATE_EVIDENCE.json). Public turn 14, public placement, public tracking after placement and public cancellation were not run in this final check; they are not claimed as live evidence.

Required submission and interview documents:

- [COMPETITION_SUBMISSION_READY.md](./COMPETITION_SUBMISSION_READY.md)
- [FINAL_PUBLIC_CUSTOMER_TRANSCRIPT.md](./FINAL_PUBLIC_CUSTOMER_TRANSCRIPT.md)
- [FINAL_PUBLIC_STATE_EVIDENCE.json](./FINAL_PUBLIC_STATE_EVIDENCE.json)
- [INTERVIEW_MASTER_GUIDE.md](./INTERVIEW_MASTER_GUIDE.md)
- [SOURCE_CODE_WALKTHROUGH.md](./SOURCE_CODE_WALKTHROUGH.md)
- [INTERVIEW_QUESTIONS_AND_ANSWERS.md](./INTERVIEW_QUESTIONS_AND_ANSWERS.md)
- [TWO_HOUR_INTERVIEW_STUDY_PLAN.md](./TWO_HOUR_INTERVIEW_STUDY_PLAN.md)

Final verdict: **READY TO SUBMIT WITH DOCUMENTED LIMITATIONS**. No competition submission was made.

Exact local verification commit for this handoff: `2355d3ddd32f457ee18c4e45c6f1867436b364af`. Public GitHub release remains `4a0564b36a4f3709bd23892d35e6b18e4279aee6`.
