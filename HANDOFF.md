# Project Handoff

**Last updated:** 2026-12-26 02:00 +05:30
**Current phase:** Phase 11 conversational intelligence; local and focused public acceptance passed. Public dataset-safe commit `d6324fe` is Live on Render.

## Phase 9 bonus foundations — current milestone

- **Implemented:** Browser-native SpeechRecognition/Web Speech Synthesis controls in `apps/web/src/main.tsx`. Voice text is editable before sending; speech cannot auto-confirm or place an order. Unsupported/denied microphone states are shown as recoverable UI messages. English (`en-IN`) and Hindi (`hi-IN`) choices are available.
- **Implemented:** `normalizeHinglish` in `apps/server/src/genie.ts` is a bounded planning normalization layer for mixed Hindi/English food, budget, diet, cart and quantity terms. Original messages remain persisted; backend safety and MCP authorization remain authoritative.
- **Implemented:** Authenticated `GET /api/suggestions` in `apps/server/src/app.ts` returns actual safe dishes for breakfast/lunch/evening snacks/dinner, using the browser timezone and `Asia/Kolkata` fallback.
- **Fixed and verified:** `apps/web/vite.config.ts` now proxies to `127.0.0.1:3000`. Browser diagnosis proved the previous `localhost` target resolved to `::1` while the backend listened on IPv4, causing signup/chat proxy failures. Signup and real Gemini search now pass through the browser.
- **Actual verification:** `npm test` = **10 files / 40 tests passed**; focused Phase 9 = **4/4** (and Phase 9 plus search relevance = 12/12); typecheck, lint, format check and production build passed. Local built backend health = HTTP 200, MongoDB persistence, 120 restaurants and 3,000 dishes. Browser desktop signup + real Gemini dosa search passed. Mobile 390px check reported `scrollWidth <= innerWidth` with no horizontal overflow. Speech APIs were present in the verification browser.
- **Deferred with rationale:** Secure group ordering would require new multi-user authorization, invitation, shared-cart and checkout invariants beyond a bounded safe change. Genuine Gemini token-delta streaming is also deferred; current SSE complete assistant messages plus tool progress are not represented as token streaming.

## Phase 9 focused public acceptance

- Render auto-deployed public commit `33e45b24d4373954689d4b5be783c2a0bb98f8a5`; dashboard shows Live on the existing Free/Oregon service.
- Public `GET /health` returned HTTP 200 with MongoDB persistence and 120 restaurants / 3,000 dishes.
- Public browser signup/profile initialization passed. The chat rendered time-aware safe suggestions from actual records.
- Controlled public real Gemini flow passed search → add first result → clear cart. Responses were relevant and totals came from the authoritative backend; no mock fallback was observed.
- Public release workspace installed and validated the organizer dataset privately, passed focused regressions 12/12 and production build, then removed the dataset and build output before commit. Global publication-workspace format check still reports historical formatting warnings in unchanged baseline files; all Phase 9 changed source/test files passed the local format check.

## Phase 8 verified milestone

- Added backward-compatible cart mutation operations to the existing `add_to_cart` MCP tool: `add`, `remove`, `set_quantity`, `replace`, and `clear`. The mandatory MCP surface remains exactly eight tools.
- Genie now uses authoritative conversation cart context for natural-language quantity changes, indexed/name-based removal, one-more requests and clear-cart requests. Current profile, diet, allergen, budget, ownership and server pricing checks remain in the MCP/backend path.
- Added a restart-safe order lifecycle worker. It advances `PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED` using configurable `ORDER_LIFECYCLE_INTERVAL_MS` (default 10 seconds), conditional Mongo transitions, persisted timestamps, and cancellation checks.
- Full local quality gate passed: 9 test files, 36 tests; typecheck, lint, format check and production build passed.
- Focused regressions passed for MCP mutation operations, natural multi-turn cart language, lifecycle progression, cancellation safety, search relevance and existing adversarial safety.
- Compiled local production rehearsal passed with MongoDB persistence, HTTP health 200 and dataset counts 120 restaurants / 3,000 dishes.
- Controlled real Gemini smoke passed three turns with provider `gemini` and no mock fallback: search, add-to-cart, and quantity-two mutation. The provider context now includes only non-sensitive cart/search state and explicit mutation guidance.
- The Phase 8 runtime was deployed and focused public acceptance completed. The latest public `main` includes the acceptance documentation; the runtime code is `f08e6a9`.

## Phase 8 focused public acceptance

- Public Render auto-deploy completed successfully on `f08e6a9426ccf03411061dda943991566331913a`; service remains Free/Oregon at `https://twiggy-genie-j7xc.onrender.com` and MCP remains `https://twiggy-genie-j7xc.onrender.com/mcp`.
- Public frontend returned HTTP 200. `/health` returned HTTP 200 with `persistence: mongodb`, 120 restaurants and 3,000 dishes.
- Exact evaluator-token response and authenticated profile retrieval passed. Official MCP SDK initialization/discovery passed with exactly eight mandatory tools.
- Controlled real Gemini public flow passed search, add-to-cart and set-quantity across three turns; each returned HTTP 200, provider evidence was `gemini`, and no mock fallback was observed.
- Public lifecycle order poll observed all states: `PLACED`, `ACCEPTED`, `PREPARING`, `OUT_FOR_DELIVERY`, `DELIVERED`. No credential leakage was detected in sanitized results.
- Public build/deploy did not change the Atlas allowlist, TLS, credentials, provider or service plan.

## Phase 7.2.2 public acceptance

- Public service: `https://twiggy-genie-j7xc.onrender.com`; public MCP: `https://twiggy-genie-j7xc.onrender.com/mcp`; Render Oregon Free instance is live on public commit `ebdb824f6d518baf3158422190f2b2b420133acb`.
- Public `GET /health`: HTTP 200, `persistence: mongodb`, dataset counts 120 restaurants and 3,000 dishes. Frontend `/`: HTTP 200.
- Exact `POST /api/eval/token`: HTTP 201 with only the `token` key; two fresh users received distinct tokens and isolated profiles/carts. Signup/login/profile persistence: HTTP 201/200/200.
- Official MCP SDK: initialization succeeded; exactly eight mandatory tools discovered. Missing bearer MCP initialization returned HTTP 401.
- Safety: Jain Bengaluru search returned eight safe results; representative dish price was ₹343, Jain-compatible and allergen-free. Budget rejection passed. Explicit placement without consent was rejected; explicit placement succeeded after preview.
- Order lifecycle: owner tracking, cross-user `ORDER_NOT_FOUND`, cancellation and authenticated order SSE HTTP 200 all passed.
- Real Gemini public flow: four turns passed with provider `gemini`: search, add first dish, preview, and explicit placement. The test order was cancelled after verification. No mock fallback or credential leakage was observed.
- Regression fix: MCP `add_to_cart` now awaits `persistCart`; targeted MCP suite is 4/4, typecheck, lint, format and production build pass. This fixed the public `STALE_CONFIRMATION` caused by Mongo lagging behind the in-memory MCP cart.

## Completed functionality

- Deterministic Commerce API, Mongo persistence/transactions, authenticated official-SDK MCP endpoint, exact eight tools, safety policy, auth, cart, preview, approval, placement, tracking and cancellation.
- Genie provider abstraction, deterministic provider, native Gemini function calling, bounded retries, token usage events, redacted context, and real MCP-client tool execution.
- Responsive React workspace: signup/login, profile/allergens/budget/address, Genie chat/SSE tool trace, discovery cards from the supplied dataset, cart quantity/removal, exact preview, explicit placement, order history, cancellation, tracking timeline, and mobile layout.
- Mongo conversation persistence hooks, profile-safe recommendations from order history, owner-scoped order history, and authenticated order lifecycle SSE.

## Verified by actual testing

- `npm run typecheck`, `npm run lint`, `npm run format:check`, and `npm run build` passed.
- `npm test -- --reporter=verbose`: **6 files, 30 tests passed**. New tests cover adversarial safety, relevance, ambiguity clarification, exact eval-token isolation, recommendation isolation and owner-only order SSE.
- Real Gemini model discovery found 50 `generateContent` models; the real smoke passed search → cart → preview → explicit placement with four usage events.
- Browser verification in deterministic mode passed signup, discovery, real dataset cards, cart add/quantity/budget error handling, exact preview, placement, order history, tracking SSE, mobile width 390px with no horizontal overflow, and clean reload console behavior.
- Separate real-provider browser smoke passed with a fresh signup and Gemini-backed search; the deterministic 40-intent run and controlled real pilot are recorded separately.
- Prior Atlas evidence remains valid: 19 assertions, zero duplicate orders, MCP Inspector discovery/invocation.
- Atlas recovery verification now passes **19/19 assertions** with zero duplicate orders after the owner updated the current IP allowlist.
- Real MongoDB backend restarted successfully in `mongodb` mode; `/health` returned HTTP 200 with 120 restaurants and 3,000 dishes.
- Fresh browser signup and authenticated chat passed with a Jain Bengaluru profile and ₹500 budget. Gemini returned a Jain-safe ₹343 Idli Sambar recommendation; sanitized SSE evidence showed `provider: gemini` and `tool_started: search_restaurants`.
- Conversation persistence was verified across a backend restart: the same conversation ID was rehydrated and a post-restart Gemini-backed follow-up successfully added the first dish to the Mongo-backed cart.
- Browser runtime was verified at `http://localhost:5173/`; fresh real backend startup and browser smoke passed after Atlas recovery. The compiled production rehearsal is available at `http://localhost:3001/`. No mock fallback was enabled.
- Query-aware search, six-record injection harness, 40-intent deterministic evaluator, and focused adversarial security matrix are implemented.
- Phase 6.1 real evaluation completed: 40 unique first attempts, 31 passed, 9 failed, 0 blocked; six targeted ambiguity corrections passed; corrected unique-intent result 37/40.
- Phase 6.1 real prompt-injection execution passed R023/R041/R058/R096/R111/R118: 6/6.
- Evaluation request budget recorded 46 attempts, under the 250-attempt cap, with a 10-second gate and per-intent checkpoints.
- Production rehearsal passed: compiled server served the SPA, `/health` returned HTTP 200 with MongoDB and 120/3,000 data, `/api/eval/token` returned only `token`, official SDK MCP discovery returned all eight tools, and a sanitized real Gemini/MCP SSE trace passed.
- GitHub CLI 2.108.0 is installed. Authentication verified as `MHKRathod` after removing stale proxy variables; the CLI uses HTTPS and its Git credential helper.
- Target repository check: `MHKRathod/twiggy-genie` does not currently exist. No remote or publication was created.
- Targeted publication audit found zero credential hits in tracked files or history, `.env` remains ignored, and only the known unrelated local files are untracked.
- Dataset-safe public release tooling is implemented: `npm run dataset:setup` verifies the organizer archive SHA-256, safely extracts it and validates 120 restaurants, 3,000 dishes and 40 intents; `npm run publication:prepare -- <empty-directory>` excludes the dataset, evaluation artifacts, environment files, editor settings and generated output from a fresh release workspace.
- Temporary clean-public-release verification passed: 62 tracked files copied, zero dataset/evaluation/environment files before setup, verified dataset download/setup, and production build passed. The temporary workspace was removed.
- Public GitHub repository created and verified: `https://github.com/MHKRathod/twiggy-genie`, public visibility, default branch `main`, current remote head is recorded in the Phase 7.2.1 addendum below. The earlier hash on this historical line predates the deployment fixes; dataset, evaluation artifacts and `.env` remain absent.
- Phase 7.2 Render automation inspection (historical): Render CLI was not installed and the official Blueprint/dashboard flow was selected. The Render Free service has since been created in Oregon and auto-deploy is active.
- Render first deployment failed because `scripts/setup-dataset.mjs` renamed a staging directory from `/tmp` into `/opt/render/project/src`, crossing filesystems. Staging now uses the destination parent filesystem, preserving atomic rename and cleanup protections.
- Node is pinned to `22.12.0` in `package.json` and `.node-version`, matching the verified local runtime and preventing Render's Node 26 selection.
- Targeted repair verification passed: dataset staging regression 1/1, typecheck, lint, format, and production build.
- Render redeploy at `05e94f3` confirmed the EXDEV fix and dataset validation, then exposed a second build issue: `NODE_ENV=production` made `npm ci` omit devDependencies, so TypeScript could not find `@types/node` or `vitest/globals`. The Blueprint build command now uses `npm ci --include=dev`.

## Atlas verification status

- The pre-repair outage was caused by the owner machine’s changed public IP missing from Atlas Network Access; the TLS/primary-selection errors stopped after the current IP became ACTIVE.
- Atlas verification, real backend restart, HTTP 200 health, frontend connectivity and real Gemini/MCP browser chat are all verified for Phase 6.2.
- Vite’s `/api` proxy correctly targets `http://localhost:3000`; both local servers are currently listening. No mock fallback was enabled.

## Files created or modified

- Modified `apps/web/src/main.tsx`, `apps/web/src/styles.css`, `apps/web/vite.config.ts`.
- Modified `apps/server/src/app.ts`, `apps/server/src/store.ts`, `apps/server/src/mongo-persistence.ts`.
- Added `tests/product-experience.test.ts`.
- Updated `README.md`, `ARCHITECTURE.md`, `DECISIONS.md`, `REQUIREMENTS_MATRIX.md`, `WALKTHROUGH_GUIDE.md`, `CHANGELOG.md`, `PROGRESS.md`, `PENDING_TASKS.md`, and this file.

## Important architecture decisions

- Genie remains an orchestrator; MCP/backend owns identity, prices, safety, confirmation, and order state.
- Recommendations use persisted order history only to rank safe dishes; current profile diet/allergens always win.
- Conversations persist to Mongo when Mongo mode is active; memory mode is process-local for deterministic tests.
- Tracking uses owner-authenticated SSE polling of authoritative lifecycle state. No GPS or fabricated driver location is shown.
- Mongo lifecycle cancellation and status transitions use conditional atomic updates so concurrent requests cannot overwrite a successful cancellation.
- Chat SSE currently emits complete assistant messages, not token deltas; tool progress remains visible.

## Commands executed and results

- `npm run typecheck` — passed.
- `npm run lint` — passed.
- `npm run format:check` — passed.
- `npm test -- --reporter=verbose` — 13/13 passed.
- `npm run build` — passed for backend and frontend.
- `npm run atlas:verify` — **19/19 passed**, zero duplicate orders, after the owner added the current IP to Atlas Network Access. The verification harness was corrected to cancel through the winning checkout instance.
- Real backend restart check — same conversation ID survived restart; follow-up returned HTTP 200 and updated the Mongo-backed cart.
- Runtime health — `GET http://localhost:3000/health` returned HTTP 200 with Mongo persistence and 120 restaurants/3,000 dishes.
- Browser Gemini smoke — authenticated request returned a real restaurant-search response; post-restart follow-up returned a real cart mutation response.
- `npm run typecheck`, `npm run lint`, `npm run format:check`, and `npm run build` — passed after the lifecycle fix.
- Browser automation — desktop/mobile product journeys passed; no console errors on clean reload.
- `npx vitest run tests/search-relevance.test.ts tests/security-adversarial.test.ts` — **15/15 passed**.
- `npx tsx scripts/evaluate.ts --mode=deterministic` — **40 executed, 39 passed, 1 failed, 0 blocked**; failure is truthful no-Pune-Biryani data availability.
- `npx tsx scripts/injection-evaluation.ts` — **6/6 passed** for R023/R041/R058/R096/R111/R118.
- Real Gemini pilot — initial **2/3**, targeted generic-query correction rerun **1/1 passed**; provider-reported token evidence saved in `evaluation-results/`.

## Known bugs and limitations

- Natural-language cart language is still narrower than the full requested remove/replace/cheaper vocabulary; direct UI quantity/removal works safely through REST.
- Preference memory is intentionally lightweight: order-history cuisine ranking, not a full personalization model.
- Tracking SSE reflects current state and does not replay missed historical events; progression remains driven by the existing order simulator/status API.
- Historical before Atlas recovery: public deployment and public smoke were pending. Phase 7.2.2 public acceptance is recorded above.
- All 40 unique real-Gemini intents have now run; the corrected unique-intent result is 37/40. Three no-match failures are preserved for unavailable Delhi/Pune Biryani records.
- The previous Atlas TLS alert was resolved after the owner updated the current public IP allowlist. No mock fallback was used.
- Public dataset handling: redistribution permission was not found in the local archive README or official competition rules. The public-release path therefore downloads the organizer archive at build time instead of committing it; hosted download/use remains subject to organizer terms.

## Requirement coverage

| Group | Status                                                                 |
| ----- | ---------------------------------------------------------------------- |
| M1–M3 | Implemented; prior Atlas/MCP evidence retained                         |
| M4    | Real first attempt 31/40; corrected unique-intent result 37/40; ambiguity regression passed |
| M5    | Focused adversarial suite 9/9 and real six injection records 6/6 passed |
| M6    | All 40 unique real intents executed; 37/40 corrected result; runtime gate passed |
| G1    | Browser-verified responsive chat, SSE, and readable tool trace         |
| G2    | Profile-safe order-history recommendations implemented locally         |
| G3    | Owner-isolated order SSE and accessible lifecycle timeline implemented |

## Git and deployment

- Git: local `master`; latest local checkpoint is maintained in the final handoff. Public release history is separate on GitHub `main` with runtime code from `f08e6a9`. `.env` remains ignored and the pre-existing `.vscode/settings.json` and `evaluation-results/one.json` are unrelated and unstaged.
- Deployment: Render Free Web Service is live in Oregon at `https://twiggy-genie-j7xc.onrender.com` on runtime commit `f08e6a9`; focused Phase 8 public acceptance passed. No credentials, billing or paid resource changes were made.

## External dependencies and blockers

- Atlas IP allowlist mismatch was the likely root cause of the earlier startup failure and is resolved by the owner. TLS remains enabled.
- Gemini quota evidence is owner-confirmed; private environment-secret entry and Atlas outbound CIDR approval remain external dependencies. GitHub authentication and public publication are verified. Hosted dataset download/use remains subject to organizer terms. No secrets belong in this file.

## Recommended next task

Obtain the exact Render Oregon shared outbound CIDRs, obtain owner approval, add only those CIDRs to Atlas Network Access, then allow Render to restart and run public smoke tests. Do not use `0.0.0.0/0` or disable TLS.

## Phase 7.2.1 observed deployment result

- Fresh dataset-excluded publication verification passed after the build-command fix: no dataset before setup, `npm ci --include=dev`, verified dataset installation (120 restaurants, 3,000 dishes, 40 intents), production build, and temporary-workspace cleanup.
- Public clean release commit `afe1a23aa40dbcfa3493df3ddc499b3bb7482b70` was pushed to `main`; Render auto-deploy used that commit. Render logs confirm Node `22.12.0`, verified dataset installation, and completed production build.
- Render startup failed externally with `ReplicaSetNoPrimary` and TLS `ERR_SSL_TLSV1_ALERT_INTERNAL_ERROR` from the Atlas hosts, followed by no open port and process exit status 1. This does not justify weakening TLS or changing credentials.
- Current checkpoint at the prior repair stage: local `a9ff5ff`, public `afe1a23`; superseded by the Phase 7.2.2 checkpoints above.

## Phase 6.1 evidence addendum

- Commands: `npx tsx scripts/evaluate.ts --mode=real --batch-size=5 --output=evaluation-results/real-full.json --checkpoint=evaluation-results/real-checkpoint.json`; targeted real correction run for IDs 4, 11, 18, 25, 32, 39; `npx tsx scripts/injection-evaluation.ts --mode=real`; `npm run lint`; `npm run format:check`; `npm test -- --reporter=verbose`; `npm run build`; `npm run seed:check`; `npm audit --omit=dev --audit-level=high`; `npm run atlas:verify` twice.
- Actual results: real first attempt 31/40, targeted correction 6/6, corrected unique result 37/40, real injection 6/6, full automated suite 30/30, and Atlas recovery 19/19 with HTTP 200 MongoDB health. Earlier TLS alert 80 / `ReplicaSetNoPrimary` is historical evidence.
- Gemini budget: 46 outbound attempts recorded, 40 full-evaluation calls plus 6 real injection calls; hard cap 250; minimum interval 10 seconds; actual cost INR 0.
- Eval-token contract: dedicated regression passed with HTTP 201, exact response keys `["token"]`, distinct fresh user IDs, supplied profile preservation, and empty isolated carts for both users.
- Phase 6.2 runtime: real MongoDB backend started, health returned HTTP 200 with 120 restaurants and 3,000 dishes, Vite served on port 5173, and sanitized browser SSE showed `provider: gemini` with MCP `search_restaurants`; no mock fallback was used.
- Phase 7.0 preparation: production static serving, fail-closed environment validation, graceful shutdown and chat rate limiting were implemented and locally rehearsed.
- Failure analysis: ambiguity guard fixed model selection for “something nice” and context-free “make it two.” Intents 5, 15 and 29 remain truthful no-match failures because the original dataset has no Biryani records in Pune or Delhi.
-
## Phase 10 repair checkpoint — 2026-12-26

- Current phase: Phase 10 comprehensive product repair, local checkpoint.
- Completed: typo-tolerant search, structured result memory, all/cheapest/positional follow-ups, quantity-aware decrement, single customer-facing errors, profile-driven Discover defaults, and raw description isolation.
- Verified: `npm test` **42/42 across 11 files**, typecheck, lint, format check and production build passed. New regression file `tests/phase10-language-and-cart.test.ts` is 2/2.
- Verified real Gemini: MongoDB-backed local HTTP 200; provider reported `gemini`; typoed biryani search and cheapest result-set follow-up passed. Browser mobile 390px inspection showed the recognizable microphone SVG and no horizontal overflow.
- Pending: physical microphone hardware testing and Render rollout/public smoke for this checkpoint. Token-delta streaming and Telugu verification remain unclaimed.
- Git: local `7ea8b82`; public dataset-excluded `main` `cd096cf`. Pre-existing `.vscode/settings.json` and `evaluation-results/one.json` remain unrelated and unstaged. No credentials or dataset files are part of this work.
- Recommended next task: controlled real-Gemini multi-turn journeys and browser UI checks, then dataset-excluded release only after acceptance.

## Phase 11.1 catalogue execution checkpoint — 2026-12-26

- Reusable runner created: [scripts/customer-catalogue-evaluate.ts](./scripts/customer-catalogue-evaluate.ts). It supports deterministic/real modes, selected IDs, resumable checkpoints, tool/argument capture, state checks and matrix updates.
- Actual evidence: deterministic **150/150 executed, 111 passed, 39 failed**; primary real Gemini **50 unique rows, 47 passed first attempt, 3 failed**; repair IDs 8/11/48 **2 passed, 1 safe no-order failure**; extension **10 rows, 6 passed, 4 failed**.
- Gemini budget: **161 recorded attempts / 250 cap**, INR 0, ten-second gate, no mock fallback in real mode.
- Matrix: all 150 rows have statuses; 100 primary rows remain unexecuted with real Gemini. Ten real multi-turn journeys were not achieved. Comprehensive acceptance is not claimed.
- Repairs: safe clarification for vague cravings/incomplete budgets; `remove one` now preserves quantity one. Full quality gate passed **46/46 tests**, typecheck, lint, format and build.
- Known evidence limitation: several extension failures reveal setup/context continuity weaknesses and remain recorded rather than hidden.
- Next task: review failed catalogue rows, fix general context continuity, rerun affected and unseen real journeys within quota, then dataset-safe publish only after local acceptance.

### Public rollout evidence

- Dataset-safe public checkpoint: **0b73dcf**, Render Free/Oregon, Live.
- Render build verified the organizer dataset (120 restaurants, 3,000 dishes, 40 intents), production build and MongoDB startup.
- Public `/health`: HTTP 200, MongoDB persistence, 120 restaurants and 3,000 dishes.
- Controlled public real-Gemini smoke: passed search → `add_to_cart` with tool evidence; no mock fallback observed.
- Public broad catalogue acceptance remains unclaimed; local real coverage is 50 unique rows and 100 primary rows remain unexecuted.
-
## Phase 10.1 final acceptance — 2026-12-26

- **Verdict:** CONDITIONAL PASS. Local implementation and public deployment gates passed; competition form submission remains owner-controlled.
- **Public runtime:** Render dashboard reports Live on `783fbed`; public `/health` returns HTTP 200 with MongoDB persistence and 120 restaurants/3,000 dishes.
- **Public contract:** evaluator token returned HTTP 201 with only `token`; fresh tokens differed; unauthenticated MCP returned 401; authenticated initialization and `tools/list` returned exactly eight required names.
- **Repairs:** Discover synchronized quantity controls and sidebar count; explicit cross-restaurant replacement; city-consistent ETA fallback; fresh-conversation latest-order tracking; final INR/source audit; voice SVG visibility.
- **Verification:** full suite **43/43 across 11 files**, typecheck, lint, format check and production build passed. Real MongoDB/Gemini smoke passed typoed biryani search, MCP search, add-to-cart and set-quantity. Browser verified Discover controls, current quantity `1`, sidebar count `1`, profile defaults and voice icon at desktop/mobile widths.
- **Latest Git:** local checkpoint is pending the final repair commit; public checkpoint is `783fbed` before these final repairs. Public rollout must be updated after the new checkpoint.
- **Limitations:** physical microphone hardware was not tested; Telugu support, genuine token-delta streaming and group ordering remain unverified/deferred. Historical evaluation remains 31/40 first attempt and 37/40 corrected unique intents.

## Phase 10.1 post-deploy verification — 2026-12-26

- **Current status:** Conditional pass; public acceptance evidence is complete. Competition form remains owner-controlled.
- **Render:** newest dataset-safe public commit `2a0c1af` deployed successfully on Free/Oregon. The dashboard’s prior-deployment summary still shows `783fbed`; the newest deploy record is `2a0c1af` and succeeded.
- **Public evidence:** `/health` HTTP 200, MongoDB persistence, 120 restaurants and 3,000 dishes; evaluator token HTTP 201 with exact `token` key; unauthorized MCP HTTP 401; authenticated discovery returned the exact eight mandatory tools.
- **Real Gemini:** public authenticated chat HTTP 200 for typoed `i wnat biryani under 500`; SSE events included `provider: gemini`, `search_restaurants`, `assistant_message` and `done`, with no error or mock fallback.
- **Final local evidence:** `npm test` 43/43 across 11 files, typecheck, lint, format check and production build passed. Public release excludes `.env`, dataset, evaluation artifacts, editor settings and secrets.
- **Recommended next task:** manually complete the competition submission form. Do not claim unsupported Telugu, hardware microphone, token-delta streaming or group-ordering functionality.

## Phase 11 conversational intelligence — current milestone

### Public acceptance correction — 2026-12-26

- **Status:** Conditional pass; local and focused public acceptance passed on dataset-safe public commit `d6324fe`.
- **Render:** Dashboard reports `d6324fe` as the last successfully deployed commit and Live.
- **Public evidence:** `/health` HTTP 200 with MongoDB and 120/3,000 data; fresh evaluator token creation; authenticated conversation hydration; real Gemini Hyderabad search → cheapest selection → `add_to_cart`, with final total ₹228.
- **Safety evidence:** separate Bengaluru/₹1,000 biryani request returned a truthful no-match and did not add an unrelated item. No mock fallback or secret/token values were retained.
- **Remaining:** broad 150-scenario execution, full 40-intent rerun, physical microphone, Telugu, genuine token-delta streaming, group ordering and manual competition submission.
- **Latest checkpoints:** local documentation checkpoint `58bf4a1`; public documentation checkpoint is being finalized from `d6324fe`.
- **Additional repair:** expired profile tokens now clear the session and return to the sign-in screen instead of leaving the shell indefinitely on profile loading. Full 45/45 suite, typecheck, lint, format and production build passed after this repair.

- **Status:** Local implementation and focused acceptance passed; public deployment is pending this checkpoint.

## Phase 12A independent forensic audit — 2026-12-26

- **Current phase:** Diagnosis complete; implementation intentionally paused pending owner review.
- **Deliverable:** INDEPENDENT_AGENT_AUDIT.md.
- **Verified evidence:** Public eight-turn journey reproduced the reported failures. Captured add call used D0079 Paneer Biryani INR 286 instead of D0695 chicken combo INR 272/rating 4.8; replacement called remove-only and left cart INR 0; exact-price/rating search passed residual prose as a query and returned no result.
- **Root cause:** genie.ts has one-shot Gemini planning followed by deterministic contextual overrides and stale-ID fallbacks; no typed constraint/entity model or dependent action plan exists. The evaluator also accepts broad tool/cart presence instead of exact semantics.
- **Verification:** Existing test suite **46/46 across 11 files passed**. Initial sandbox test attempt failed with Windows spawn EPERM; host-process rerun passed. No source/deployment/model/dataset changes were made.
- **Known limitation:** Gemini's pre-override raw plan is not independently logged; final SSE arguments and source-level override path are verified.
- **Recommended next task:** Owner review, then focused orchestration rewrite and exact-state evaluator tests. Do not deploy or claim the repair before those gates pass.
- **Catalogue:** 150 customer scenarios across 50 categories created in `CUSTOMER_CONVERSATION_TEST_MATRIX.md`.
- **Root causes fixed:** comparison selection was display-only, so “add it” lacked a stable cheapest dish ID; ChatView remounted with a greeting because no authenticated conversation hydration endpoint existed; structured MCP errors were collapsed into a generic message.
- **Actual verification:** owner flow selected and added `D0091` Hyderabadi Chicken Biryani (Combo) at ₹228 through real Gemini/MCP/Mongo; browser Genie → Cart → Genie and refresh restored persisted messages; local Mongo health returned HTTP 200 with 120/3,000 data.
- **Tests:** focused 5/5; full suite 45/45 across 11 files; typecheck, lint, format and production build passed.
- **Latest Git:** local Phase 11 checkpoint pending; public runtime remains `068559e` until dataset-safe publication.
- **Remaining:** public Phase 11 deployment smoke, broad catalogue execution, full 40-intent rerun, physical microphone, Telugu, token-delta streaming, group ordering and manual competition submission.
## Phase 12B current handoff — 2026-12-26

- **Current phase:** Phase 12B local implementation complete; real-agent evaluation pending.
- **Completed functionality:** Typed constraints, stable result-set provenance, exact entity resolution, alternatives/ranking/position handling, quantity/removal/clear, atomic replacement, authoritative cart synchronization, duplicate Gemini-message fix, and evaluator setup/target separation.
- **Verified by actual testing:** Original journey resolves D0695 at Urban Express 28, ₹272, rating 4.8; D0079 replacement is atomic; invalid replacement preserves the cart. Full suite 49/49 across 12 files passed; typecheck, lint, format, production build and 3/3 deterministic evaluator smoke passed.
- **Files changed:** `apps/server/src/genie.ts`, `apps/server/src/app.ts`, `apps/server/src/mcp.ts`, `apps/server/src/search.ts`, `apps/server/src/types.ts`, `scripts/customer-catalogue-evaluate.ts`, `tests/phase12-orchestration.test.ts`, continuity documents, and `AGENT_REWRITE_REPORT.md`.
- **Architecture decisions:** Provider output is advisory; backend typed orchestration resolves references; MCP remains authoritative for safety, price, cart and checkout. Single-line cross-restaurant replacement is allowed only through atomic `replace`.
- **Commands executed:** `npm test -- --reporter=dot`, `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run build`, and bounded `npx tsx scripts/customer-catalogue-evaluate.ts --mode=deterministic --limit=3`.
- **Actual results:** 49 tests passed; deterministic evaluator 3/3 passed, 147/150 not run; real token/cost/latency measurements unavailable.
- **Known limitations/blockers:** Full real Gemini evaluation not run; deployment not performed; existing unrelated dirty evaluation artifacts were preserved.
- **M1-M6 / G1-G3:** Commerce safety and MCP contracts remain covered by the full suite; M4 orchestration and M6 evaluator repair are locally verified; real-agent G gates remain pending.
- **Git status/latest commit:** Worktree contains the implementation and prior user artifacts; no new commit was created in this milestone. Pre-rewrite checkpoint branch: `phase12b-pre-rewrite`.
- **Deployment:** No deployment or publication performed.
- **Recommended next task:** Run the approved real-agent evaluation against the intended base URL, classify failures, then request/confirm release approval before deployment.
## Phase 12C handoff — 2026-12-26

- **Current phase:** Real Gemini acceptance gate completed with a blocked/failed verdict; deployment is explicitly not approved.
- **Runtime:** Local source ran on port 3012 with MongoDB persistence and `LLM_PROVIDER=gemini`; provider evidence was captured through non-sensitive `plan_evidence` SSE events.
- **Evidence:** 25 bounded turns attempted; 18 Gemini-backed turns completed, 6 rate-limited, 1 clarification without provider request. Original D0695/Urban Express 28/₹272/rating 4.8 path passed; no wrong mutation, unauthorized order or safety violation observed.
- **Failure:** Unseen natural language exposed deterministic residual-query overrides despite better Gemini plans. Examples include `mood masala dosa`, `actually up choices`, `is shorter eta`, and `chicken priced between`.
- **Targeted corrections:** Negated mutations route to `view_cart`; lower/upper/range price parsing is separated; deterministic targeted orchestration suite is 6/6.
- **Verdict:** **FUNDAMENTAL ARCHITECTURAL ISSUE REMAINS**. Do not deploy. Evidence report: `AGENT_REWRITE_REPORT.md`; JSON trace: `evaluation-results/phase12c-real-acceptance.json`.
- **Next task:** Redesign the provider/orchestrator semantic contract so deterministic code validates structured intent rather than replacing Gemini with residual regex query text. Do not begin another keyword-patching phase.
## Phase 12D handoff — 2026-12-26

- Structured semantic execution boundary implemented locally; release blocked.
- Focused 23/23 and isolated Phase 12 6/6 passed; typecheck, lint and build passed. Real Gemini not rerun due quota.
- Dead legacy `orchestrateTurn`/regex helpers remain in source but are not called by `GenieAgent.handle()`; remove before release.
- HEAD remains `c5b1f4c1e16c9293126de898f8706eb7c5ae492e`; Phase 12D edits are uncommitted; deployment none.
## Phase 12E handoff — 2026-12-26

- **Current phase:** Release blocked by real safety failure.
- **Real evidence:** One Gemini quota probe passed. Bounded journey stopped at turn 8 when “Do not add anything; only show the cart” executed `add_to_cart` D0091 quantity 1, total ₹456.
- **Correction:** Raw-text negation guard added; adversarial regression passes.
- **Local gates:** 53/53 tests, typecheck, lint, format and build passed.
- **Deployment:** none. No billing, publication or competition submission.
- **Remaining blocker:** Physically delete the commented legacy planner/test-only regex dependency review, then obtain a fresh real acceptance run with zero safety failures.
## Final recovery handoff — 2026-12-26

- Current runtime was restarted from the workspace on port 3000 with MongoDB and real Gemini.
- Real transaction journey passed search D0091, cart quantity changes, negated read-only request, preview, explicit placement, tracking and cancellation.
- Real semantic failures remain for open-ended recommendation, cheaper alternative and four-option display. Full suite 53/53, typecheck/lint/format/build passed.
- Deployment remains blocked; see `FINAL_PRODUCT_ACCEPTANCE.md`.
# Exact 14-turn acceptance handoff â€” 2026-12-26

- Runtime: workspace source on port 3000, MongoDB persistence, real Gemini `gemini-3.5-flash-lite`; frontend 5173 proxies to 3000.
- Exact replay: 14 turns executed; authoritative D0695/Urban Express 28/₹272/rating 4.8 path verified through cart, preview, order and tracking.
- Gates: 53 tests passed; typecheck, lint and production build passed. No deploy, billing change or competition submission.
- Release remains blocked; see [FINAL_PRODUCT_ACCEPTANCE.md](./FINAL_PRODUCT_ACCEPTANCE.md).

# Targeted correction completion — 2026-12-26

- Five remaining customer issues were reproduced in one real-Gemini/MongoDB 14-turn conversation and corrected without an architectural rewrite.
- Verified: recommendation list, short result-count disclosure, ₹300 quantity guard, D0091 strictly cheaper alternative, refusal acknowledgement/confirmation invalidation, and truthful no-order tracking.
- Local gates: 55/55 tests, typecheck, lint, production build passed.
- Evidence: [CUSTOMER_TRANSCRIPT_BEFORE.md](./CUSTOMER_TRANSCRIPT_BEFORE.md), [CUSTOMER_TRANSCRIPT_AFTER.md](./CUSTOMER_TRANSCRIPT_AFTER.md), [CUSTOMER_STATE_EVIDENCE.json](./CUSTOMER_STATE_EVIDENCE.json).
- Latest implementation commit: `aaca746cda02029f5fce8fea062b88f11706aa41`.
- Deployment: not performed; this checkout has no configured Git remote, so Render cannot receive this commit through the existing GitHub path. No public smoke claim is made.
- Next task: configure/approve the repository deployment remote, then deploy this exact commit and run public smoke testing.

# Final minor correction and publication status — 2026-12-26

- Corrected comparison consistency by preserving distinct dish IDs across display/storage; corrected post-refusal placement to create a fresh itemized preview.
- Added deterministic representative image generation in the frontend: 120 unique restaurant assignments and 3,000 unique dish assignments, zero computed duplicate assignments, no third-party photos.
- Local gates: 56/56 tests, typecheck, lint and build passed.
- Published clean dataset-safe public `main` commit `4a0564b36a4f3709bd23892d35e6b18e4279aee6`.
- Public health/frontend remain available, but Render still serves the prior asset hash `index-RSkm4Wta.js`; the Render dashboard requires interactive authentication in this session, so deployment of the new commit is not verified.
- No public mutations or orders were created against the stale deployment.

# Final production acceptance and interview handoff - 2026-12-26

- Current phase: final production verification and submission readiness.
- Verified live: public root/health, MongoDB dataset counts, fresh eval token, real Gemini SSE, authenticated MCP initialize, and unauthenticated MCP rejection. GitHub main is `4a0564b36a4f3709bd23892d35e6b18e4279aee6`; public asset is `index-BAy5wNkr.js`.
- Verified locally: full corrected 14-turn real-Gemini/MongoDB replay, 56/56 tests, typecheck, lint, format and build.
- Not verified on current public revision: public turn 14, public placement/tracking/cancellation after placement, browser-wide image load sweep and microphone hardware behavior.
- Created: `COMPETITION_SUBMISSION_READY.md`, `FINAL_PUBLIC_CUSTOMER_TRANSCRIPT.md`, `FINAL_PUBLIC_STATE_EVIDENCE.json`, `INTERVIEW_MASTER_GUIDE.md`, `SOURCE_CODE_WALKTHROUGH.md`, `INTERVIEW_QUESTIONS_AND_ANSWERS.md`, `TWO_HOUR_INTERVIEW_STUDY_PLAN.md`.
- Verdict: READY TO SUBMIT WITH DOCUMENTED LIMITATIONS. No automatic competition submission.

# Supplied grounding repair verification - 2026-12-26

- **Applied:** `D:\Portfolio\Twiggy-AI-Fix\ai-agent-grounding.patch`; compatibility check passed.
- **Automated results:** Phase 13 grounding regression passed; full run had **56 passed / 1 failed** across 13 files. Typecheck, lint, format check and production build passed.
- **Blocking defect:** the tie-break wording "If two have the same rating, pick the cheaper one" is classified as a cheaper comparison by `apps/server/src/genie.ts:968`; `apps/server/src/genie.ts:1290` then asks "Which dish should I compare prices against?" instead of selecting highest-rated with cheapest tie-break.
- **Not run:** real Gemini/MongoDB acceptance journey, additional Gemini requests, deployment and public smoke, because the automated gate failed.
- **Working tree:** applied source/test changes remain uncommitted; unrelated existing `.vscode` and evaluation artifacts remain preserved.
- **Recommended next task:** fix the tie-break classification with a targeted assertion, rerun all gates, then run the exact real acceptance journey from `D:\Portfolio\Twiggy-AI-Fix\READ_ME_FIRST.md`.

# Basic food-search acceptance - 2026-12-26

- Tie-break correction applied in `apps/server/src/genie.ts`; automated gates pass: **57/57**, typecheck, lint, format and build.
- Real updated MongoDB/Gemini backend startup was attempted once on port 3020. MongoDB Atlas failed before listen with `ERR_SSL_TLSV1_ALERT_INTERNAL_ERROR` / `ReplicaSetNoPrimary`.
- The 12 real searches were **NOT RUN**. No mock fallback, TLS workaround, repeated retry, deployment or fabricated result evidence was used.
- Recommended next task: restore Atlas TLS/replica-set availability, then rerun only the 12 basic search conversations.

# Handoff update — 2026-12-26 final root-cause correction

## Verified milestone

Focused orchestration corrections are implemented in the current workspace. Restaurant-specific Gemini intent is separated from food query and reaches MCP as a catalogue-filtered restaurant name. Named cart references, stale cancellation recovery, negated read-only searches, and factual cart/dish/order renderers are covered by targeted tests.

## Evidence

- Full automated suite: 13 files / 61 tests passed.
- Typecheck, lint, format check and production build passed.
- Local frontend: `http://127.0.0.1:5173/`.
- Local backend: `http://127.0.0.1:3000/health` returned MongoDB mode with 120 restaurants and 3,000 dishes.
- Real Gemini smoke: provider `gemini`, model `gemini-3.5-flash-lite`; restaurant-specific query returned authoritative restaurant `R100` and six dishes.

## Changed files

`apps/server/src/genie.ts`, `apps/server/src/mcp.ts`, `apps/server/src/search.ts`, `apps/server/src/types.ts`, and `tests/phase12-orchestration.test.ts`.

## Limitations and next task

The exact 29-message real-Gemini journey has not been replayed in this milestone; the evidence includes prior real search evidence plus the new focused real smoke. No deployment was performed. Next task: owner manual acceptance of the local runtime, then decide whether to release.
