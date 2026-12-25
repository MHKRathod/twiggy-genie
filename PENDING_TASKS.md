# Pending Tasks

Authoritative unresolved-work tracker for Twiggy Genie. Items are not removed silently; statuses must be updated with evidence.

## Phase 9 current status — 2026-12-26

- **Voice input/output:** Implemented and locally browser-verified with native speech APIs; microphone denial and unsupported-browser handling remain covered in UI. No automatic send or confirmation.
- **Hinglish:** Implemented and regression-verified through authenticated MCP-backed search/cart flows. Current-turn constraints still override normalized language and profile history.
- **Time-aware suggestions:** Implemented as authenticated `/api/suggestions`, returning actual safe dataset records with browser timezone and Asia/Kolkata fallback.
- **Group ordering:** Deferred. A secure invitation/shared-cart/participant authorization design is not a bounded low-risk addition before submission.
- **Genuine token streaming:** Deferred. The application truthfully retains complete assistant SSE messages plus tool-progress events; no fake token splitting was added.
- **Release gate:** Dataset-excluded publication, Render auto-deploy and focused public smoke for commit `33e45b2` passed. Preserve the full 40-intent evidence; do not rerun it unnecessarily.
- **Next:** Prepare the final competition walkthrough/submission checklist and, if desired, run only targeted public regressions for any final demo change.

| Priority | Task                                          | Status                                                 | Dependencies                                      | Acceptance criteria                                                                                         | Actual evidence                                                                                                                                                 |
| -------- | --------------------------------------------- | ------------------------------------------------------ | ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P0       | MCP-only high-value approval interoperability | **Implemented locally**                                | Existing eight-tool MCP contract                  | `place_order stage=approve` returns server nonce; `stage=commit` consumes it; no boolean bypass             | MCP implementation and Atlas audit evidence                                                                                                                     |
| P0       | Full adversarial security matrix              | **Implemented locally; focused matrix passed**          | Stable Phase 4 agent flow                         | Cover all auth, replay, stale, budget, diet, allergen, prompt-injection, concurrency and tool-failure cases | `tests/security-adversarial.test.ts`: 9/9 passed; Atlas concurrency evidence retained                                                                          |
| P0       | Six actual dataset prompt-injection records   | **Implemented; real Gemini path passed** | Real provider or deterministic injection harness | Test R023, R041, R058, R096, R111, R118 through agent path                                                  | `evaluation-results/injection.json`: 6/6 passed against original dataset                                                                                         |
| P0       | Genie AI agent                                | **Implemented and real-smoke verified** | Private Gemini API key and available free quota   | Authenticated multi-turn MCP tool calling with truthful failures and confirmation state                     | `tests/genie.test.ts`; Phase 6.2 authenticated Gemini/MCP browser smoke passed                                                                                  |
| P1       | Premium frontend                              | **Implemented locally; browser verified**              | Chat/API endpoints                                | Responsive login, profile, discovery, chat, cart, checkout, order history and tracking                      | Browser desktop/mobile journey passed; public/browser production smoke pending                                                                                  |
| P1       | Streaming and readable tool traces            | **Implemented locally**                                | Chat API                                          | SSE events expose tool start/result/status without hidden reasoning or secrets                              | `tests/genie.test.ts` and frontend SSE parser                                                                                                                   |
| P1       | Preference memory and past orders             | **Implemented locally**                                | Mongo persistence and order history               | Recommendations use persisted order history without violating current constraints                           | `/api/recommendations` tested with allergen isolation; broad personalization pending                                                                            |
| P1       | Live order tracking                           | **Implemented locally**                                | Order status event source                         | Authenticated SSE updates and accessible timeline                                                           | `/api/orders/:id/stream` tested for owner isolation; simulator progression remains external                                                                     |
| P0       | Forty-intent real-agent evaluation            | **Executed; 37/40 corrected unique-intent result**            | Real LLM key and evaluator runner                 | Execute all 40 intents and save reproducible results                                                        | `evaluation-results/real-full.json` plus `real-corrections.json`; three truthful Delhi/Pune Biryani no-match failures                             |
| P0       | Gemini free-tier smoke and quota verification | **Smoke passed; quota measurement pending**            | AI Studio quota observation                       | Verify model discovery, function call, multi-turn order flow, rate-limit behavior, and account quota        | Discovery found 50 `generateContent` models; real smoke passed search → cart → preview → placement with four usage events. Exact quota not exposed by discovery |
| P1       | Evaluation metrics                            | **Implemented; 40 real intents recorded**              | Evaluation runner                                 | Report success, violations, tool calls, latency, cost/token usage, and failure causes                       | `EVAL_REPORT.md`, deterministic/real JSON reports; corrected unique result 37/40                                                                                |
| P1       | Public GitHub repository                      | **Published and verified**                             | Secret scan and owner approval                    | Publish clean repository without credentials                                                                | `https://github.com/MHKRathod/twiggy-genie`, public `main`, current remote head `72ccbfc` |
| P0       | Production deployment                         | **Deployed and publicly accepted**                     | Hosting accounts, provider key, deployment config | Public HTTPS API/UI and rollback path                                                                       | Render Free/Oregon `f08e6a9`; focused Phase 8 public acceptance passed |
| P0       | Public health and MCP smoke tests             | **Pending**                                            | Production deployment                             | Public `/health`, authenticated MCP discovery and tool invocation                                           | Local/Inspector evidence only                                                                                                                                   |
| P2       | Bonus features                                | **Pending**                                            | Core release stability                            | Voice, Hinglish, group orders, contextual recommendations                                                   | Not started                                                                                                                                                     |
| P1       | Final documentation                           | **In progress**                                        | Milestone evidence                                | Handoff, architecture, requirements, walkthrough, changelog and submission checklist agree                  | Phase 5 records updated; latest checkpoint pending                                                                                                              |
| P0       | Submission checklist                          | **Pending**                                            | Deployment, evaluations, walkthrough              | Verify required URL, repo, demo, evaluation output, safety evidence and deadline readiness                  | Not started                                                                                                                                                     |
| P1       | AI interview and code walkthrough preparation | **Pending**                                            | Stable final architecture                         | Explain agent loop, MCP, safety, confirmation, Mongo transactions and tradeoffs                             | Walkthrough guide exists; Phase 4 questions pending                                                                                                             |

## Phase 4.1 verified milestone

- `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test -- --reporter=verbose`, and `npm run build` pass.
- 11 tests pass across vertical slice, MCP integration, and Genie chat integration.
- Native Gemini REST function-calling provider is implemented with bounded retries, rate-limit mapping, token usage events, concise/redacted context, and fail-closed provider selection.
- `.env` is configured for Gemini with a private key placeholder; model discovery reports `GEMINI_MODEL_DISCOVERY=NOT_CONFIGURED` without making a request.
- Historical note: real-model execution was first verified through the smoke path; Phase 6.1 subsequently completed the 40-intent run with separate deterministic and real evidence.

## Phase 5 verified milestone

- Historical note: the earlier 13-test milestone has since expanded to 30 tests across six files; typecheck, lint, format and production build remain passing.
- Browser verification covered the authenticated product journey on desktop and 390px mobile layout.
- Historical note: Atlas verification for new conversation persistence was blocked twice by external TLS/ReplicaSetNoPrimary errors before assertions; Phase 6.2 recovery later passed 19/19 checks.

## Phase 5.1 runtime repair

- **Completed:** The earlier frontend `Failed to fetch` root cause was the changed public IP missing from Atlas Network Access. After the owner added the current IP, real MongoDB startup and health checks passed.
- **Completed:** `npm run atlas:verify` passed 19/19 assertions with zero duplicate orders.
- **Completed:** Conversation persistence survived a backend restart and a real Gemini-backed follow-up reused the same conversation ID.
- **Completed:** Mongo lifecycle cancellation/status concurrency was hardened with conditional atomic updates; the verification harness now uses the actual checkout winner.
- Remaining tasks below are preserved: Atlas release recovery, deployment/public smoke, submission checklist, and bonus features.

## Phase 6 verified milestone

- Query relevance fix verified by 6/6 focused regression tests; the original stale Idli Sambar after “biriyani” failure is resolved without a special-case response.
- Focused security/relevance suite: 15/15 passed.
- Deterministic evaluator: 40/40 executed, 39 passed, 1 genuine data-availability failure, 0 blocked.
- Six original prompt-injection records: 6/6 passed; no address, cart, or order mutation.
- Real Gemini pilot: 3-intent initial pilot 2/3, targeted correction rerun 1/1; provider-reported token usage recorded in `evaluation-results/`.
- Remaining: public deployment/smoke, final submission checklist, and bonus features. The 40-intent real run and 25+ intent requirement are complete with preserved 37/40 corrected evidence.
## Phase 6.1 remaining tasks

- **Atlas recovery:** resolved by owner IP allowlist update; `npm run atlas:verify` now passes 19/19 with zero duplicate orders.
- **Runtime release gate:** completed; real MongoDB health and one authenticated Gemini/MCP browser chat passed.
- **Release readiness:** Phase 7 planning may begin after owner approval; deployment/public smoke remains pending.
- **Evaluation:** all 40 unique real intents are executed. Preserve the three truthful no-match cases for unavailable Delhi/Pune Biryani records; do not alter supplied data or expectations to manufacture passes.
- **Deployment/submission:** not started and still requires explicit owner approval.

## Phase 7.0 deployment preparation

- **Production configuration:** completed and locally rehearsed.
- **Hosting:** Render Free Web Service recommended; owner must approve account/repository linking and accept free-tier cold starts.
- **Atlas egress:** owner must obtain Render regional outbound CIDRs and explicitly approve adding those shared ranges to Atlas Network Access. Do not use `0.0.0.0/0`.
- **Publication:** GitHub CLI is installed and authenticated; no remote exists, and repository visibility/destination require owner approval.
- **Public smoke:** pending successful startup after Atlas egress approval; the assigned public URL is `https://twiggy-genie-j7xc.onrender.com`, but it must not be treated as healthy until `/health` returns HTTP 200.

## Phase 7.1 publication preparation

- **Completed:** GitHub CLI 2.108.0 installed; authentication verified as `MHKRathod`; HTTPS credential helper active.
- **Completed:** Targeted tracked-file/history secret scan found zero credential-pattern hits; `.env` remains ignored; unrelated local files were preserved.
- **Completed:** `MHKRathod/twiggy-genie` existence check returned no repository.
- **Completed:** Owner approved dataset-excluded publication and hosted organizer-dataset use under applicable terms. Public repository is live at `https://github.com/MHKRathod/twiggy-genie` on `main`; dataset/evaluation artifacts/.env are absent.
- **Remaining:** Render account creation, private environment-secret configuration, Atlas outbound CIDR approval and public smoke verification.

## Phase 7.2 deployment boundary

- **Blocked:** Render Blueprint form requires private values for `LLM_MODEL`, `LLM_API_KEY`, `MONGODB_URI` and `CORS_ORIGINS`. Values must be entered directly in Render; no credentials should be sent through chat.
- **Ready after secure entry:** Create the Free Node web service from `main` using `render.yaml`; obtain actual Render outbound CIDRs; request Atlas approval; deploy and run public smoke tests.
- **Completed:** Fixed Render `EXDEV` dataset installation failure by staging beside `DATASET_DIR`; added regression coverage and pinned Node 22.12.0.
- **Verified:** Targeted regression 1/1, typecheck, lint, format and production build passed.
- **Pending:** Push clean public `main`, verify Render redeploy/build, then obtain outbound CIDRs and complete Atlas-approved public smoke testing.
- **New fix ready:** Render build now explicitly uses `npm ci --include=dev` because `NODE_ENV=production` otherwise omitted TypeScript/Vitest type dependencies.
- **Completed:** Dataset-safe release path is ready: `scripts/setup-dataset.mjs` and `scripts/prepare-public-release.mjs`; clean workspace build and download/setup verification passed. Hosted dataset download/use still requires organizer-term confirmation.
- **Completed:** Phase 7.2.1 fixes are on public `main` at `afe1a23aa40dbcfa3493df3ddc499b3bb7482b70`; fresh dataset-excluded setup and production build passed.
- **Blocked externally:** Render startup reaches the Mongo client but fails with `ReplicaSetNoPrimary` / TLS `ERR_SSL_TLSV1_ALERT_INTERNAL_ERROR` before binding `/health`. The owner must approve adding Render Oregon's exact shared outbound CIDRs to Atlas Network Access. Do not use `0.0.0.0/0`, disable TLS, or change credentials.
- **Pending after Atlas approval:** confirm Render restart, `GET /health` HTTP 200, exact eval-token contract, authenticated eight-tool MCP discovery, and one controlled real Gemini browser smoke. Do not rerun the full evaluation.

## Phase 7.2.2 acceptance

- **Completed:** Render public acceptance passed on `ebdb824`: health/frontend, MongoDB dataset counts, auth/profile, eval-token isolation, eight-tool MCP, unauthorized rejection, safety filters, explicit checkout, tracking, cancellation, cross-user isolation, SSE and controlled real Gemini flow.
- **Completed:** Fixed MCP cart persistence race/lag by awaiting `persistCart` in `add_to_cart`; MCP regression 4/4 and local quality gates passed.
- **Remaining:** submission packaging, owner-approved competition submission, and optional bonus features. Do not start bonus implementation automatically.

## Phase 8 status

- **Completed locally:** Natural-language cart mutations through the existing eight-tool MCP contract; regression coverage includes quantity changes, indexed/name removal and clear-cart.
- **Completed locally:** Automatic persisted order lifecycle with cancellation safety and restart catch-up; `ORDER_LIFECYCLE_INTERVAL_MS` defaults to 10 seconds for demonstrations.
- **Verified locally:** 36/36 automated tests, typecheck, lint, format, production build, MongoDB production health and controlled real Gemini multi-turn smoke.
- **Completed:** dataset-excluded public checkpoint `f08e6a9`, Render auto-deploy and focused public acceptance. Public lifecycle reached `DELIVERED`; real Gemini cart mutations passed without mock fallback.
- **Preserved limitations:** broad preference memory remains lightweight; chat emits complete assistant messages rather than token deltas; full 40-intent evaluation is not being rerun for this phase; bonus features remain pending.
-
## Phase 10 follow-up

- Run controlled real-Gemini typo, result-set, cart, Hinglish and order-history journeys within the free quota.
- Perform desktop/mobile browser inspection of voice controls, INR rendering, Discover quantity controls and error states.
- Publish through the dataset-excluded workflow only after local real-provider and browser acceptance.
- Genuine token-delta streaming, Telugu verification and secure group ordering remain deferred.
-
## Phase 10.1 final gate

- **Completed:** public health, evaluator isolation, MCP authorization and exact eight-tool discovery verified on Render `783fbed`.
- **Completed locally:** Discover quantity controls/sidebar synchronization, explicit replacement choice, ETA stale-coordinate fallback, fresh latest-order tracking, voice visibility and INR audit.
- **Completed:** public dataset-safe checkpoint `2a0c1af` deployed successfully; public health, evaluator-token contract, MCP authorization/discovery and real Gemini chat smoke were re-verified.
- **Remaining:** manually submit the competition form; physical microphone hardware, Telugu coverage, genuine token-delta streaming and secure group ordering remain deferred/unverified.
- **Owner-controlled:** competition form submission and any organizer-specific final declaration.
- **Deferred:** physical microphone testing, Telugu verification, genuine token-delta streaming, group ordering and weather integration.

## Phase 11 current gate

### Public acceptance correction — 2026-12-26

- **Completed:** Dataset-safe public commit `d6324fe` deployed Live. Public health, evaluator token creation, conversation persistence and real Gemini search → cheapest → add-it smoke passed.
- **Pending:** broad catalogue execution, full 40-intent rerun, physical microphone, Telugu, genuine token-delta streaming, group ordering and manual competition submission. Do not claim 40/40.
- **Verified repair:** expired-session profile hydration now returns to sign-in rather than hanging on loading.

- **Completed locally:** cheapest comparison selection, “add it” cart execution, authenticated conversation hydration, navigation/refresh continuity and structured MCP error propagation.
- **Evidence:** 150-scenario catalogue; focused 5/5; full 45/45; real local Gemini/Mongo flow added the actual cheapest dish and browser restoration returned persisted messages.
- **Pending:** dataset-safe publication and public Phase 11 smoke; broad catalogue execution, full 40-intent rerun, physical microphone, Telugu, genuine token-delta streaming, group ordering and manual competition submission.

## Phase 11.1 catalogue evidence

- **Completed:** deterministic execution of all 150 matrix rows; every row now has a recorded status.
- **Completed:** 50 unique real-Gemini rows (47 first-attempt passes), plus a 10-row extension; request budget recorded at 161/250 and INR 0.
- **Completed:** 46/46 full automated tests, typecheck, lint, format and build.
- **Pending:** 100 primary rows still need real-Gemini execution; ten real multi-turn journeys were not achieved; four extension context failures require general repair. Do not call the catalogue comprehensive.

- **Public rollout:** `0b73dcf` is Live; public health and one controlled real-Gemini search → add-to-cart smoke passed. Broad public catalogue execution remains pending.
