# Phase 11 Conversational Intelligence Report

**Date:** 2026-12-26  
**Scope:** Owner-reported “cheapest → add it” failure, conversation continuity, structured references and focused customer acceptance.

## Catalogue and execution totals

- Designed: **150 scenarios across 50 categories** in [CUSTOMER_CONVERSATION_TEST_MATRIX.md](./CUSTOMER_CONVERSATION_TEST_MATRIX.md).
- Deterministic automated scenarios executed this milestone: **5/5 focused**, **45/45 full suite** after the repair.
- Real Gemini scenarios executed locally: **4 confirmed provider usage events** covering search, cheapest comparison, add-it follow-up and browser search. No mock fallback was used.
- Continuous browser journey: **passed** for authenticated search, visible response, Genie → Cart → Genie, refresh hydration and MongoDB conversation restoration.
- Public Phase 10.1 evidence remains historical and separate: public runtime `068559e` is the previous release before this Phase 11 implementation.

## Public Phase 11 acceptance addendum

- Render reports dataset-safe public commit `d6324fe` as Live on Free/Oregon.
- Public `/health` returned HTTP 200 with `persistence: mongodb`, 120 restaurants and 3,000 dishes.
- A fresh isolated evaluator user was created successfully; authenticated `GET /api/conversations/latest` returned the six-message conversation after the smoke journey.
- Real Gemini public journey passed in Hyderabad: `I want biryani` invoked `search_restaurants`; `Show me the cheapest one` selected Hyderabadi Chicken Biryani (Combo) at ₹228; `Add it to my cart` invoked `add_to_cart` and returned `Cart updated. Your total is ₹228.`
- A separate Bengaluru/₹1,000 journey truthfully returned no safe match and did not add an unrelated dish. No mock fallback was observed and temporary token/output files were deleted.

## Root causes

### Cheapest selection was not persisted

Search stored the first result in `lastSearch.dishId`. The deterministic comparison response calculated the cheapest dish only for display and did not persist the comparison result. When the next message was “Add it to my cart”, Gemini could omit the dish ID and the authorization fallback had no selected comparison entity to resolve. In the owner’s failure this ended as a generic operation error rather than a grounded action.

### Conversation UI remounted with a fresh local greeting

`ChatView` initialized its React state with only the greeting. Conversations were persisted by the backend, but there was no authenticated endpoint for retrieving the latest conversation and no hydration effect when the tab remounted. Navigation therefore hid the conversation even though MongoDB still contained it.

### Error details were discarded

MCP structured errors were converted into `MCP_TOOL_ERROR`, and the frontend received one generic message. This obscured budget, restaurant conflict, unavailable dish and other actionable reasons.

## Repairs

- Added persisted `selectedDishId` and `selectedReason` fields to structured search context.
- Cheapest comparisons now select and persist the actual result ID.
- “Add it”, “add one more” and generic add fallbacks use the most recently selected entity before the first search result.
- Added authenticated `GET /api/conversations/latest`, filtered by `userId` and sorted by `updatedAt`.
- `ChatView` hydrates messages and conversation ID on mount, including tab navigation and browser refresh.
- Structured MCP errors now retain their safe customer-facing message; no backend authorization or safety check was weakened.
- Added regression coverage for cheapest selection, add-it resolution, conversation restoration and cross-user isolation.

## Evidence

| Check | Result |
|---|---|
| Owner flow: search biryani → cheapest | Passed; actual cheapest was Hyderabadi Chicken Biryani (Combo), `D0091`, ₹228 |
| Owner flow: “Add it to my cart” | Passed; `add_to_cart` received `dishId: D0091`, quantity 1; Mongo cart persisted the same item |
| Local real Gemini provider | Passed; SSE usage identified `provider: gemini`; no mock fallback |
| Local MongoDB health | Passed; HTTP 200, MongoDB, 120 restaurants, 3,000 dishes |
| Conversation endpoint | Passed; same authenticated conversation and two persisted messages returned after refresh |
| Genie → Cart → Genie | Passed; message remained visible after returning to Genie |
| Cross-user conversation isolation | Passed in automated regression; other evaluator user receives no conversation |
| Full suite | 45/45 passed across 11 files |

## Safety and limitations

- Backend remains authoritative for identity, dish IDs, price, availability, diet, allergens, budget, cart ownership, confirmation and order state.
- The eight mandatory MCP tools are unchanged.
- No dataset records were modified and no credentials were exposed.
- Broad 150-scenario execution, full 40-intent rerun, physical microphone testing, Telugu coverage, genuine token-delta streaming and group ordering remain unexecuted/deferred.
- The public deployment has not yet received this Phase 11 checkpoint; publication follows the local acceptance gate.
