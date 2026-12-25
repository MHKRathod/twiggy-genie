# Twiggy Genie — Phase 11 Final Acceptance Addendum

**Date:** 2026-12-26

## Phase 11 status

**Public correction:** Dataset-safe commit `d6324fe` is Live on Render. Public health, evaluator-token creation, conversation persistence and real Gemini search → cheapest → add-it smoke passed. Broad catalogue execution and deferred capabilities remain unclaimed.

**CONDITIONAL PASS locally; public rollout pending.** The owner-reported “cheapest → add it” and disappearing conversation defects are repaired and verified locally. The Phase 10.1 public evidence below remains historical until the Phase 11 dataset-safe release and public smoke complete.

- Catalogue: 150 scenarios across 50 categories.
- Focused regressions: 5/5; full suite: 45/45 across 11 files.
- Real local Gemini/Mongo: selected and added actual `D0091` Hyderabadi Chicken Biryani (Combo), ₹228, after “show me the cheapest” → “add it”.
- Browser: Genie → Cart → Genie and refresh restored the authenticated conversation through MongoDB-backed hydration.
- Remaining before final public acceptance: dataset-safe publication, public real-Gemini journey, broad catalogue execution and deferred capability limitations.

## Verdict

**CONDITIONAL PASS.** The application is competition-ready from the verified engineering and deployment evidence. The competition form is not submitted automatically. Physical microphone hardware, Telugu coverage, genuine token-delta streaming and group ordering remain unverified/deferred.

## Public deployment evidence

- Application: https://twiggy-genie-j7xc.onrender.com
- MCP: https://twiggy-genie-j7xc.onrender.com/mcp
- Render service: Free/Oregon, dashboard status Live.
- Latest verified public source/runtime checkpoint: `2a0c1af` (Render auto-deploy succeeded; `783fbed` is retained only as the prior deployment record).
- `/health`: HTTP 200, MongoDB persistence, 120 restaurants and 3,000 dishes.
- `POST /api/eval/token`: HTTP 201, exact response keys `token`, fresh tokens distinct.
- Unauthorized MCP initialization: HTTP 401.
- Authenticated MCP initialization: HTTP 200; `tools/list`: exactly eight names: `search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, `cancel_order`.

## Implemented repairs

- Discover minus/current/plus controls use server-authoritative cart state and update the sidebar count.
- Cross-restaurant cart conflicts explain the issue and require an explicit “Replace cart and add” choice.
- Stale profile coordinates more than 50 km from the selected city fall back to the city reference for ETA calculation.
- Fresh-conversation tracking and order-history questions can resolve the authenticated user’s latest order through `track_order`.
- Catalogue-aware typo tolerance, structured result-set follow-ups and natural cart mutation behavior remain enabled.
- Voice controls use recognizable SVG microphone/speaker icons, editable speech drafts, denial handling and no automatic order confirmation.
- INR output was audited in browser rendering and source; no remaining tracked mojibake currency literal was found in the repaired paths.

## Actual verification

- `npm test`: **43/43 tests, 11 files passed**.
- `npm run typecheck`: passed.
- `npm run lint`: passed.
- `npm run format:check`: passed.
- `npm run build`: passed.
- Real MongoDB local health: HTTP 200, 120/3,000 dataset counts.
- Real Gemini local journey: provider `gemini`; typoed `i wnat biryani`; authenticated MCP search; add first result; set quantity to two.
- Browser local desktop Discover: profile defaults Bengaluru/veg/₹500; quantity controls visible; clicking plus produced quantity 1 and sidebar Cart 1.
- Browser mobile inspection: microphone icon visible and no horizontal overflow in the existing 390px check.
- Post-deploy public smoke: `/health` HTTP 200 with MongoDB and 120/3,000 counts; evaluator token HTTP 201 with exact `token` response; unauthorized MCP HTTP 401; authenticated MCP discovery returned exactly eight tools; public chat HTTP 200 with `provider: gemini`, `search_restaurants` and no error.

## Evaluation and compliance

- Historical real evaluation: 31/40 first attempt, 37/40 corrected unique intents. No 40/40 claim is made.
- Six prompt-injection records: 6/6 historical pass evidence retained.
- Dataset remains excluded from the public repository and is downloaded through the pinned, validated setup script.
- No credentials, tokens, raw evaluation users or local editor settings were published.
- AI budget remains INR 0; no billing or paid fallback was enabled.
- The eight-tool MCP contract is preserved.

## Limitations

- Physical microphone hardware testing was not performed.
- Telugu support, genuine token-delta streaming, secure group ordering and weather integration remain deferred.
- Free Render instances may cold-start with delays.

## Submission links

- Public repository: https://github.com/MHKRathod/twiggy-genie
- Public application: https://twiggy-genie-j7xc.onrender.com
- Public MCP: https://twiggy-genie-j7xc.onrender.com/mcp
- Submission form: intentionally not submitted by automation.
