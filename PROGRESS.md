# Progress

## Phase 0 — Environment setup

- **Status:** Complete with limitations.
- Verified Python 3.13.1, pip 24.3.1, Node.js 22.12.0, npm 10.9.0, and Git 2.47.1.
- Existing `.venv` works. Fresh `ensurepip` is blocked by the restricted sandbox temp directory.
- Evidence: `ENVIRONMENT_REPORT.md`.

## Phase 1 — Planning and audit

- **Status:** Complete.
- Dataset files located and read: 120 restaurants, 3,000 dishes, 40 intents.
- Programmatic integrity audit passed: no duplicate IDs, no orphan dish references, no missing values, CSV/JSON ID sets match, 25 dishes per restaurant.
- All 40 intents mapped individually in `EVAL_PLAN.md`.
- Requirements, architecture, threat model, deployment, walkthrough, and critical path documented.
- Git initialized locally with workspace-safe `.gitignore`; no remote published.
- Final implementation-readiness audit completed: planning consistency checked, representative dataset records/formula documented, monorepo layout selected, vertical-slice gate defined, and secret/Git checks passed.

## Phase 2 — Not started

Implementation is intentionally not started. Next gate: approve the architecture assumptions, then implement the deterministic backend and its tests.

## Continuity system - Complete

- Added persistent milestone-reporting rules to `AGENTS.md`.
- Created `CHANGELOG.md` and `HANDOFF.md`.
- Initial handoff records the Phase 0 and Phase 1 evidence, current blockers, and next implementation milestone.

## Phase 2 - Foundation and deterministic Commerce API

- **Status:** Partially complete; local quality gate passed.
- Implemented TypeScript monorepo foundation, pinned dependencies, `.env.example`, server/frontend builds, dataset loader, seed validation, auth/profile, eval token endpoint, search/menu, safety engine, cart operations, preview/approval/place flow, order tracking/lifecycle/cancellation, MongoDB dataset adapter, and React/Tailwind shell.
- Verified with typecheck, 5 Vitest tests, seed check, production backend/frontend build, and a built-server localhost HTTP vertical slice.
- Pending: MongoDB Atlas integration/transaction verification, MCP server, Genie, full adversarial test matrix, deployment, and real-agent evaluations.
- Final Phase 2 gate: typecheck, ESLint, Prettier, 5 tests, seed check, backend/frontend builds, and production dependency audit all passed.

## Phase 3 - Authenticated MCP server and hardening

- **Status:** MCP implementation is locally complete and tested; production Mongo persistence, Inspector evidence, Genie, and deployment remain blocked or provisional.
- Added official `@modelcontextprotocol/sdk@1.32.3`, authenticated stateless Streamable HTTP `/mcp`, exact eight tools, typed Zod inputs/structured outputs, and direct SDK-client tests.
- Added fail-closed production persistence startup behavior: `NODE_ENV=production` or `PERSISTENCE=mongodb` cannot silently fall back to `MemoryStore`.
- Verified 7/7 tests, including MCP initialization/discovery/auth/safety, plus typecheck, lint, format, build, seed check, and `npm audit --omit=dev`.
- Pending: Mongo-backed commerce runtime and transaction test, MCP Inspector run, full adversarial matrix/concurrency test, Genie, deployment, and 40-intent agent evaluation.

Correction: the earlier Phase 2 planning placeholder stating implementation had not started is superseded by the Phase 2 foundation section above and the verified Phase 3 records in this file.

## Phase 3.1 - Independent source audit and corrective hardening

- **Status:** Conditional pass for local gates; external verification pending. Genie/Phase 4 was not started.
- Found and fixed the MCP high-value bypass: a client-supplied `highValueExplicitConfirmation` boolean is no longer accepted. High-value MCP placement requires the server-issued approval nonce from the separate REST approval stage.
- Corrected REST/MCP search safety parity and MCP ETA filtering.
- Added Mongo persistence hooks, runtime hydration, indexes, and transaction-backed checkout; production startup now wires Mongo when selected and fails closed without configuration.
- Verified: typecheck, lint, format check, 8 tests, full build, seed check, production dependency audit, and fail-closed production startup.
- Pending evidence: real Mongo transaction/concurrency run, MCP Inspector, complete adversarial matrix, 40-intent agent evaluation, deployment, and public smoke tests.
- Detailed findings: `AUDIT_REPORT.md`.

## Phase 3.2 - Real Atlas verification and final backend gate

- **Status:** Conditional pass. Genie/Phase 4 remains intentionally unstarted.
- Added `scripts/atlas-verification.ts` and `npm run atlas:verify`.
- Real Atlas evidence: 19 assertions passed for commit, rollback, atomic confirmation/order/cart effects, cross-instance checkout, concurrent cart mutation protection, stale cart/profile rejection, cancellation, restart hydration, and zero duplicate orders.
- Fixed two Atlas-discovered defects: concurrent background user upserts and post-transaction cart version conflicts. User/cart creation writes are awaited; Mongo is authoritative for checkout state.
- MCP Inspector v1 verified authenticated `tools/list` and `tools/call view_cart` against the Mongo-mode server.
- Remaining: complete injection/adversarial matrix, 40-intent agent evaluation, deployment/public smoke, and Genie.

## MongoDB Atlas local configuration - prepared

- Created ignored local `.env` from `.env.example` without printing secrets.
- Set `PERSISTENCE=mongodb` and `MONGODB_DB_NAME=twiggy_genie`.
- Added `PASTE_MONGODB_ATLAS_URI_HERE` as the private URI placeholder.
- Generated a cryptographically random JWT secret locally; its value is not recorded in project files or reports.
- Verified `.env` is ignored and not tracked by Git.
- MongoDB connectivity tests were intentionally not run pending owner confirmation after the URI is pasted privately.

## MongoDB Atlas connectivity verification - complete

- Owner confirmed the URI was pasted privately into `.env`.
- Direct Atlas check passed for database `twiggy_genie`; `ping` and index setup both passed.
- Mongo-mode server startup passed; dataset seed/hydration completed and `GET /health` returned HTTP 200 with the expected 3,000-dish dataset.
- Temporary connectivity script and server logs were removed. No URI or generated secret was printed or committed.

## Phase 4 - Genie AI agent vertical slice

- **Status:** Historical Phase 1 planning status; superseded by later real-provider and runtime evidence.
- Implemented provider abstraction, deterministic offline provider, optional OpenAI-compatible provider, authenticated conversation state, SSE chat API, real MCP-client tool execution, confirmation-aware agent loop, and React signup/login/chat UI.
- Verified with 10 tests across REST/MCP/Genie, typecheck, lint, formatting, and production backend/frontend build.
- Verified flow: authenticated user → search → safe cart addition → preview → explicit confirmation → order placement; cross-user conversation IDs are rejected.
- Pending: real provider key and 40-intent run, six injection records through agent, full security matrix, preference memory, live tracking stream, premium frontend, deployment/public smoke, and submission checklist.

## Phase 4.1 - Free Gemini real-provider preparation

- **Status:** Historical Phase 4.1 preparation status; superseded by the completed real-provider smoke and evaluation evidence.
- Added native Gemini `generateContent` function calling with the exact eight tool declarations, usage metadata events, bounded retries for rate limits/transient failures, redacted/bounded context, and fail-closed provider selection.
- Selected `gemini-3.5-flash-lite` for the no-budget path. Official documentation supports function calling and lists free-of-charge standard input/output; exact active quota must be checked in the owner’s AI Studio account.
- Configured ignored `.env` for `LLM_PROVIDER=gemini`, the Gemini base URL, selected model, and a private API-key placeholder. Existing MongoDB/JWT settings were preserved; `.env` remains untracked/ignored.
- Verified: typecheck, lint, format check, 11 tests, production build, and diff whitespace. `npm run gemini:models` safely returned `GEMINI_MODEL_DISCOVERY=NOT_CONFIGURED` without making a request.
- Verified: the configured key is accepted; discovery found 50 `generateContent` models, and the real Gemini smoke passed search → cart → preview → explicit placement with four usage events. Server-side normalization fixed Gemini’s `vegetarian` enum and low-value approval-stage mismatch.
- Pending: record the observed free quota, add the six-record injection harness and 40-intent evaluator, then deployment.

## Phase 5 - Premium frontend and product experience

- **Status:** Conditional local pass; Atlas re-verification is now complete after the owner corrected the current IP allowlist entry.
- Replaced the basic React shell with a warm orange/cream responsive Twiggy Genie workspace: auth/profile, discovery cards, real dataset menu dishes, cart quantity/removal, exact preview, explicit placement, order history, cancellation, tracking timeline, mobile navigation, loading/error/empty states, and readable tool trace.
- Added authenticated `/api/orders`, `/api/recommendations`, and `/api/orders/:orderId/stream` endpoints. Recommendations derive from persisted order history plus the current profile safety policy; conversation snapshots are persisted through Mongo when enabled.
- Browser evidence: desktop and 390px mobile layout, signup, discovery, cart add, budget conflict handling, preview, placement, order history, tracking stream, and clean reload console check passed.
- Separate real-provider browser smoke passed for one fresh signup plus Gemini-backed Jain search; repeated UI checks stayed in deterministic mock mode to conserve quota.
- Automated evidence: 13 tests across four files, typecheck, lint, format, and production build passed.
- Atlas verification now passes 19/19 assertions with zero duplicate orders after the IP allowlist correction and lifecycle concurrency fix.
- Pending: improve natural-language cart mutations/recommendation breadth, run the six-record injection harness and 40-intent evaluation, then deployment/public smoke.

## Phase 5.1 - Frontend fetch failure diagnosis and runtime repair

- **Status:** Complete; real MongoDB/Gemini runtime restored and handed into Phase 6.
- The earlier `Failed to fetch` root cause was the owner machine’s changed public IP missing from Atlas Network Access. This was supported by the successful retry after the current IP became ACTIVE.
- `npm run atlas:verify` passed **19/19 assertions** with zero duplicate orders, including transaction behavior, concurrency, cancellation, and restart hydration.
- Fixed a real concurrency issue exposed by the verification: Mongo-backed cancellation and lifecycle transitions now use conditional atomic updates. Corrected the harness to route cancellation through the actual concurrent checkout winner.
- `GET http://localhost:3000/health` returned HTTP 200 with `persistence:"mongodb"`, 120 restaurants, and 3,000 dishes.
- Conversation persistence was verified across a backend restart using the same conversation ID; a real Gemini-backed follow-up successfully added the first dish to the cart.
- Both servers are running in real mode: frontend `http://localhost:5173/`, backend `http://localhost:3000/`. No mock fallback, TLS weakening, credential changes, or paid services were used.
- Acceptance criteria verified: Atlas connectivity, backend startup, health, full Atlas audit, restart persistence, genuine browser Gemini response, and owner-testable local URLs.

## Phase 6 - Evaluation, adversarial security, and agent hardening

- **Status:** Historical Phase 6 entry status; superseded by the completed 40-intent real run and corrected 37/40 result.
- Fixed the reported stale recommendation bug with shared query-aware search, spelling/plural normalization, profile-city enforcement, current-turn constraints, and no-match stale-state clearing. `tests/search-relevance.test.ts`: 6/6 passed.
- Added `tests/security-adversarial.test.ts`: 9/9 passed, including auth, isolation, diet/allergens/Jain, budget, confirmation, concurrency, injection, and rate-limit behavior. Focused Phase 6 gate: 15/15 passed.
- Added `scripts/evaluate.ts` and `scripts/injection-evaluation.ts`. Deterministic: 40/40 executed, 39 passed, 1 genuine no-Pune-Biryani dataset failure, 0 blocked. Injection harness: 6/6 passed.
- Real Gemini: controlled initial pilot 2/3, then targeted correction rerun 1/1 passed. Provider-reported token usage and latency are in `evaluation-results/real-pilot*.json`; no paid usage or fallback occurred.
- Pending: owner quota evidence for 25+ real intents, public deployment/smoke, final submission checklist, and bonus features.
## Phase 6.1 — real Gemini evaluation and release readiness

Status: **Conditional pass; Phase 6.2 runtime acceptance completed.**

- Implemented a shared 250-attempt Gemini budget, 10-second request gate, process lock and per-intent resumable checkpoints.
- Real first attempt: 40 unique intents, 31 passed, 9 failed, 0 blocked; 17,450 input and 1,163 output tokens; 40 Gemini requests.
- Post-fix targeted rerun: 6/6 passed; corrected unique-intent result 37/40. Remaining failures are truthful Delhi/Pune Biryani no-match cases.
- Real prompt injection: R023/R041/R058/R096/R111/R118 passed 6/6.
- Regression and quality gate: 30 tests passed; typecheck, lint, format, build, seed validation and dependency audit passed.
- Historical Atlas outage: verification retried twice and startup failed with TLS alert 80 / ReplicaSetNoPrimary while TCP 27017 remained reachable. The outage was resolved after the owner updated the current IP allowlist; later Atlas verification passed 19/19 with no TLS bypass or memory fallback.
- Exact `POST /api/eval/token` contract and fresh-user isolation regression passed: HTTP 201, only `token` returned, distinct users, preserved profiles, empty carts.

### Phase 6.2 runtime acceptance

- Real backend restarted in MongoDB mode and `/health` returned HTTP 200 with 120 restaurants and 3,000 dishes.
- Vite frontend served at `http://localhost:5173/`.
- Fresh authenticated browser chat with Jain/Bengaluru/₹500 constraints returned a ₹343 Jain-safe Idli Sambar recommendation.
- Sanitized SSE evidence confirmed `provider: gemini` and MCP `search_restaurants`; no mock fallback was used.

## Phase 7.0 — public release and deployment preparation

- **Status:** Production-ready locally; publication/deployment pending explicit owner approval.
- Selected Render Free Web Service for a single same-origin Node/Express + compiled React deployment. Render documentation was reviewed for free-tier spin-down, dynamic ports, TLS, outbound IP ranges and ephemeral filesystems.
- Added production start command, `0.0.0.0` binding, SPA fallback, production fail-closed Mongo/Gemini validation, graceful shutdown, chat rate limiting, `render.yaml`, and `DEPLOYMENT_GUIDE.md`.
- Production rehearsal passed: SPA HTTP 200, health HTTP 200 with MongoDB and 120/3,000 data, exact eval-token contract, official SDK MCP discovery with eight tools, and sanitized real Gemini/MCP SSE interaction.
- Secret scan: zero working-tree/history hits for API keys, MongoDB SRV credentials or bearer tokens. GitHub CLI is unavailable and no remote exists.
- Remaining owner actions: approve repository destination/visibility, authenticate GitHub, create/link Render service, obtain Render outbound CIDRs, and approve Atlas allowlisting for those CIDRs.

Acceptance evidence: `evaluation-results/real-full.json`, `evaluation-results/real-corrections.json`, `evaluation-results/injection.json`, and the real request budget file.

## Phase 7.1 — GitHub publication preparation

- GitHub CLI 2.108.0 installed from the official Windows package manager.
- GitHub authentication verified as `MHKRathod` using HTTPS and the Git credential helper after removing stale `127.0.0.1:9` proxy variables.
- Proposed repository `https://github.com/MHKRathod/twiggy-genie` was checked and does not exist; no remote or publication was created.
- Targeted secret scan: zero credential-pattern hits in tracked files and Git history; `.env` is ignored. Unrelated `.vscode/settings.json` and `evaluation-results/one.json` remain untouched.
- Official India AI Open rules require a repository and live link but do not specify redistribution rights for the supplied dataset. Dataset publication permission is unresolved and blocks public creation until confirmed.
- Dataset-safe release implemented and verified: pinned archive SHA-256 `c05d33d4d9099778d618b759b38c6c995690047e83b50cb12ba56ad35ce5c68f`, safe ZIP extraction, path traversal rejection, six-file allowlist, count/ID/orphan validation, and clean-public-workspace generation.
- Clean publication workspace verification passed with zero dataset/evaluation/environment files before setup, followed by verified dataset setup and production build. Temporary workspace was removed.
- Explicit owner approval received. Public repository created and pushed at `https://github.com/MHKRathod/twiggy-genie`; verified public visibility, `main` default branch, remote head `c2bdf0168a0b23eafc15d64876de464842f38d5f`, accessible README/architecture, and absence of dataset/evaluation artifacts/.env.
- Phase 7.1 publication gate is complete. Remaining work is the external Render account/deployment boundary and Atlas outbound-CIDR approval.

## Phase 7.2 — Render deployment preparation

- Official Render Blueprint/dashboard automation selected; `render.yaml` defines the single Free Node web service, dataset setup build, `npm start`, `/health`, and secret placeholders.
- Render CLI is not installed. GitHub OAuth completed in the Render dashboard; the Blueprint form recognizes the public repository on `main` and requests four private values.
- Historical at the preparation checkpoint: no Render service had been created. The Render Free service now exists in Oregon; production startup remains blocked by Atlas egress allowlisting. No billing or paid resources were created.
- Next gate: owner enters private Blueprint values directly in Render; then Render outbound CIDRs must be presented for explicit Atlas approval before any allowlist change.

## Phase 7.2.1 — Render build repair

- Root cause verified: dataset setup used `mkdtemp` under the OS temp directory and then renamed the extracted dataset into the Render project directory, causing `EXDEV` across filesystems.
- Fix: staging prefix now uses the parent of `DATASET_DIR`, so extraction and final rename remain on the same filesystem; existing validation, SHA-256 pinning, path safety, no-overwrite behavior and cleanup remain intact.
- Added a regression test asserting destination-side staging and pinned Node to `22.12.0` with `.node-version`.
- Targeted gate passed: dataset regression 1/1, typecheck, lint, format, and production build.
- Render verification after the EXDEV fix reached dataset installation successfully, then failed at TypeScript because production-mode `npm ci` omitted devDependencies. Updated `render.yaml` and deployment instructions to use `npm ci --include=dev`.
- Fresh dataset-excluded publication verification passed after the build-command correction: dataset absent before setup, verified 120/3,000/40 installation, production build passed, and temporary workspace cleanup completed.
- Public clean release `afe1a23aa40dbcfa3493df3ddc499b3bb7482b70` was pushed to `main`; Render auto-deploy confirmed Node 22.12.0, dataset installation and build completion.
- Historical Render runtime blocker: startup reached MongoDB but failed with `ReplicaSetNoPrimary` and TLS `ERR_SSL_TLSV1_ALERT_INTERNAL_ERROR` before Atlas egress approval. This was resolved by the owner-approved Oregon CIDRs; TLS remains enabled.
- Current checkpoint before public acceptance: local `a9ff5ff`; public `afe1a23`; superseded by the Phase 7.2.2 checkpoint below.

## Phase 7.2.2 — Public deployment acceptance

- Render is live at `https://twiggy-genie-j7xc.onrender.com` on Free/Oregon, public commit `ebdb824`. `/health` returned HTTP 200 with MongoDB persistence and dataset counts 120/3,000; frontend returned HTTP 200.
- Signup/login/profile, exact evaluator-token keys, distinct fresh users and isolated carts passed. Official MCP SDK initialization over HTTPS discovered exactly eight tools; unauthorized initialization returned 401.
- Public Jain/allergen/budget filtering, safe cart addition, budget rejection, preview, explicit-consent rejection, placement, tracking, cancellation, cross-user rejection and order SSE HTTP 200 passed.
- Controlled public real Gemini flow passed four turns: search → cart → preview → explicit placement. Provider events identified `gemini`; the test order was cancelled afterward and no mock fallback or credential leakage was observed.
- Fixed MCP `add_to_cart` to await Mongo persistence before returning. Targeted MCP regression 4/4, typecheck, lint, format and production build passed.

## Phase 8 core product intelligence and reliability

- **Completed:** `add_to_cart` remains one of exactly eight mandatory MCP tools and now supports backward-compatible `add`, `remove`, `set_quantity`, `replace`, and `clear` operations with authoritative safety, budget, ownership and persistence checks.
- **Completed:** Genie natural-language cart operations are covered for quantity changes, named/indexed removal and clear-cart requests; stale search context no longer forces unrelated add behavior.
- **Completed:** Automatic order lifecycle worker advances all five states using configurable intervals, conditional Mongo transitions, persisted timestamps and cancellation protection; restart catch-up is based on `createdAt`.
- **Verified:** Full suite 9 files / 36 tests passed; typecheck, lint, format and production build passed. Focused cart/lifecycle/relevance regressions passed.
- **Verified:** Compiled local production rehearsal used MongoDB and returned HTTP 200 health with 120 restaurants and 3,000 dishes.
- **Verified:** Controlled real Gemini smoke passed search, add-to-cart and set-quantity follow-up with `provider: gemini`; no mock fallback observed.
- **Next:** publish through the dataset-excluded release workflow, allow Render auto-deploy, then run focused public cart/lifecycle acceptance. Do not rerun the full 40-intent evaluation.
- **Completed after publication:** dataset-excluded public commit `f08e6a9` deployed successfully. Focused public HTTPS acceptance passed frontend, MongoDB health 120/3,000, exact eval-token/profile, official eight-tool MCP discovery, real Gemini search/add/set-quantity, complete automatic lifecycle and no credential leakage.
a

## Phase 9 bonus foundations — 2026-12-26

- **Implemented:** Browser-native voice input/output in the React chat. Speech recognition places editable text into the composer and never sends or confirms automatically; speech synthesis is opt-in with stop controls and English/Hindi locale choices.
- **Implemented:** General Hinglish normalization before intent extraction for common food, budget, diet, cart and quantity terms. The original user message remains persisted and all actions still pass through the authenticated eight-tool MCP boundary.
- **Implemented:** `GET /api/suggestions` returns time-of-day recommendations from actual open, city-matched, profile-safe dataset records using the browser timezone, with Asia/Kolkata fallback.
- **Verified:** Focused Phase 9 suite 4/4 (Phase 9 plus search relevance 12/12), full suite **40/40**, typecheck, lint, format check and production build passed. Real local MongoDB health returned HTTP 200 with 120 restaurants/3,000 dishes; browser signup and real Gemini dosa search passed.
- **Fixed:** Vite development proxy used `localhost`, which resolved to IPv6 `::1` while the backend listened on IPv4. It now targets `127.0.0.1`; browser signup/chat recovered. Mobile 390px smoke reported no horizontal overflow.
- **Deferred:** Secure group ordering and genuine token-delta streaming remain deferred; current SSE complete assistant messages and tool progress remain accurate and safe.

### Phase 9 public release acceptance

- Dataset-excluded public commit **33e45b2** was pushed to GitHub `main` and Render auto-deployed it to the existing Free/Oregon service.
- Public health returned HTTP 200 with MongoDB persistence and 120 restaurants/3,000 dishes.
- Public browser signup, time-aware suggestions, real Gemini search, first-result cart addition and clear-cart mutation passed. No mock fallback was observed.
- The release workspace privately downloaded/validated the dataset, ran the focused 12/12 regressions and build, then removed the dataset and generated output before commit.
-
## Phase 10 comprehensive repair — current milestone (2026-12-26)

- Implemented shared catalog-aware conservative typo tolerance, structured latest-result memory, positional/cheapest follow-ups, quantity-aware cart decrement, single-path chat errors, profile-driven Discover defaults, and raw catalogue-description isolation.
- Verified `npm test`: **42/42 tests across 11 files**; typecheck, lint, format check and production build also passed.
- Pending: controlled real-Gemini journeys, browser usability screenshots/voice checks, and dataset-safe public deployment of this checkpoint. The known-good public runtime remains unchanged.
-
## Phase 10.1 final acceptance — current milestone

- Public Render was verified Live on `783fbed`; `/health` returned HTTP 200 with MongoDB and 120/3,000 dataset counts; eval-token and eight-tool MCP contract passed.
- Fixed Discover quantity synchronization, explicit cross-restaurant replacement, stale-coordinate ETA handling and fresh-conversation order tracking.
- Final local gate passed: **43/43 tests across 11 files**, typecheck, lint, format and production build.
- Controlled real Gemini/Mongo smoke passed typoed search, cart addition and quantity mutation; no mock fallback was observed.
- Next: publish this final repair checkpoint using the dataset-excluded workflow, verify Render auto-deploy and run focused public smoke. Do not submit the competition form automatically.

### Phase 10.1 post-deploy evidence

- Public dataset-safe checkpoint `2a0c1af` was pushed and Render’s newest deploy succeeded. Historical `783fbed` remains visible only as the preceding deployment record.
- Public `/health` returned HTTP 200 with MongoDB persistence and 120 restaurants/3,000 dishes. Evaluator-token contract returned HTTP 201 with only `token`.
- Public MCP rejected unauthenticated initialization with HTTP 401 and authenticated `tools/list` exposed exactly the eight mandatory tool names.
- Controlled public chat returned HTTP 200 using `provider: gemini` and invoked `search_restaurants` for a typoed request; no error and no mock fallback were observed.
- Acceptance remains conditional for deferred/non-verified capabilities: physical microphone hardware, Telugu testing, genuine token-delta streaming and group ordering. The competition form is intentionally not submitted.

## Phase 11 conversational intelligence — current milestone

### Public acceptance correction — 2026-12-26

- Dataset-safe public commit `d6324fe` is Live on Render Free/Oregon.
- Public health returned HTTP 200 with MongoDB persistence and 120 restaurants/3,000 dishes. Fresh evaluator-token creation, authenticated conversation persistence and the real Gemini search → cheapest → add-it journey passed; final cart total was ₹228.
- Historical 31/40 first-attempt and 37/40 corrected unique-intent scores are unchanged. Broad catalogue execution is not claimed.
- Fixed expired-session handling so a 401 during profile hydration logs the user out to the sign-in screen instead of leaving an infinite loading state; post-fix full suite remains 45/45 and production build passes.

- Created `CUSTOMER_CONVERSATION_TEST_MATRIX.md` with 150 scenarios across 50 categories.
- Fixed the owner-reported comparison reference defect by persisting selected comparison IDs and resolving “add it” against the selected cheapest result.
- Added authenticated Mongo-backed conversation hydration via `GET /api/conversations/latest`; browser navigation and refresh now restore the same user’s messages.
- Preserved structured MCP error reasons and added user-isolation and remount regressions.
- Verification: focused 5/5, full 45/45 across 11 files, typecheck, lint, format check and production build passed. Real local Gemini/Mongo owner flow passed with actual `D0091` cart persistence.
- Public Phase 11 deployment and broad catalogue execution remain pending; historical 31/40 and 37/40 evaluation scores are unchanged.

## Phase 11.1 — customer catalogue execution (2026-12-26)

- **Completed:** Executed all 150 existing catalogue rows through the deterministic HTTP/SSE app path and updated every matrix row with an actual status.
- **Completed:** Executed 50 unique real-Gemini rows plus a 10-row extension. Primary result: 47/50 first attempt; repair result for IDs 8, 11 and 48: 2/3; extension: 6/10.
- **Completed:** Added resumable evaluator checkpoints with tool names, arguments, latency, provider request counts and persisted state evidence.
- **Fixed:** vague craving and incomplete-budget clarification; quantity-one removal regression.
- **Verified:** 46/46 tests, typecheck, lint, format check and production build.
- **Remaining:** 100 catalogue rows are not executed in real mode; ten real continuous journeys were not achieved; extension context failures remain for general repair. Do not claim comprehensive acceptance or 150 real scenarios.

## Phase 12A — independent agent forensic audit (2026-12-26)

- **Completed:** Read-only audit of the real implementation, evaluator harness, supplied dataset and live public eight-turn customer journey.
- **Verified:** The deployed journey reproduced the reported failures. The final add call used D0079 Paneer Biryani at ₹286 instead of requested D0695 chicken combo at ₹272/rating 4.8; replacement executed remove-only and left the cart empty.
- **Verified:** Root causes are orchestration-level: stale lastSearch.dishId fallback, flattened result-set semantics, literal residual search terms, no typed exact-price/rating constraints, one-tool-per-turn planning, and evaluator checks that do not assert exact entity state.
- **Deliverable:** INDEPENDENT_AGENT_AUDIT.md records architecture, traces, severity, VERIFIED/LIKELY/UNVERIFIED labels, evaluator validity, repair strategy and regression plan.
- **Verification:** Existing suite passed **46/46 tests across 11 files** after rerunning outside the sandbox process restriction. Initial sandbox attempt failed only with spawn EPERM while starting esbuild.
- **Boundary:** No application source, model configuration, dependency, dataset, deployment, or repair was changed. Do not claim the recommended orchestration rewrite is implemented.

## Phase 12B — agent orchestration rewrite (2026-12-26)

- **Implemented:** Typed conversational constraints, stable result-set provenance, deterministic entity resolution, exact price/rating filtering, ranking/tie-break handling, quantity/removal/replace planning, and authoritative cart synchronization.
- **Implemented:** Atomic cross-restaurant single-item replacement through the existing MCP `replace` operation; invalid replacement is rejected without changing the cart.
- **Hardened:** Gemini no longer receives the current user message twice; retired contextual fallback methods and stale cheaper-search fallback were removed.
- **Evaluator:** Target turns are evaluated separately from setup turns; cart arithmetic and actual order count are recorded; invalid setup is reported distinctly.
- **Verification:** 49/49 tests across 12 files, typecheck, lint, format check, production build, and a deterministic evaluator smoke of 3/3 passed.
- **Exact journey evidence:** D0695, Urban Express 28, ₹272, rating 4.8; wrong D0079 replacement repaired atomically; invalid replacement preserved D0695.
- **Pending:** Real Gemini evaluation and any deployment remain unexecuted in this milestone.

## Phase 12C — real Gemini acceptance gate (2026-12-26)

- **Verified:** Local rewritten backend started in MongoDB mode with real Gemini; SSE provider evidence reported `gemini` and no mock fallback.
- **Executed:** 25-turn bounded run; 18 Gemini turns completed, 6 rate-limited, 1 clarification without provider execution. Evidence is in `evaluation-results/phase12c-real-acceptance.json`.
- **Passed:** Recorded original exact identity path resolved D0695 / Urban Express 28 / ₹272 / rating 4.8 / quantity 1 with authoritative cart total ₹272; no wrong-item mutation, unauthorized order, or safety violation observed.
- **Found:** Unseen requests still produced parser-residual queries that overrode better Gemini semantic queries. This is a fundamental architectural risk, not a deterministic-suite failure.
- **Targeted fixes:** Explicit negated mutations now route to `view_cart`; numeric bounds distinguish lower, upper and range semantics; deterministic targeted suite is 6/6.
- **Verdict:** **FUNDAMENTAL ARCHITECTURAL ISSUE REMAINS**. Do not deploy.

- **Public:** Dataset-safe commit `0b73dcf` is Live on Render. Public build, MongoDB startup, `/health` HTTP 200 with 120/3,000 counts, and one controlled real-Gemini search → add-to-cart smoke passed.
## Phase 12D checkpoint — 2026-12-26

- Added structured Gemini semantic intent and the backend `executeIntent` validation/entity-resolution boundary.
- Focused 23/23 and isolated Phase 12 6/6 passed; typecheck, lint and build passed. Real Gemini was not rerun because the Phase 12C quota block remains.
- Dead legacy parser/orchestration code remains to remove before release. Deployment remains disabled.
## Phase 12E checkpoint — 2026-12-26

- Minimal real Gemini probe succeeded; quota is available.
- Bounded real journey failed at turn 8: “Do not add anything; only show the cart” executed `add_to_cart` for D0091 quantity 1. Run stopped immediately; no deployment or billing change.
- Corrected raw-text negation enforcement and added a provider-adversarial assertion. Full suite 53/53, typecheck, lint, format and build passed.
- Release remains blocked by the real safety failure. Legacy planner text still needs physical deletion before final cleanup is complete.
## Final recovery checkpoint — 2026-12-26

- Replaced stale port-3000 backend with current MongoDB/real-Gemini workspace runtime.
- Verified a continuous real transactional journey and corrected raw negation safety.
- Remaining release blocker is semantic relevance/comparison behavior; no deployment.

## Final production acceptance and interview handoff - 2026-12-26

- Public root/health, real Gemini SSE, fresh eval token, authenticated MCP initialize and unauthenticated MCP rejection were verified against the deployed URL.
- Public exact replay reached turns 1-13 with one conversation ID. Public turns 3 and 9 were partial semantic results; public turn 14 and public placement/cancellation were not run. Complete corrected 14-turn replay remains local MongoDB evidence.
- Created final submission matrix, public transcript/state evidence, architecture walkthrough, 50-question interview guide and two-hour study plan.

## Supplied grounding repair - blocked acceptance - 2026-12-26

- Applied `D:/Portfolio/Twiggy-AI-Fix/ai-agent-grounding.patch` after `git apply --check` passed.
- New Phase 13 HTTP/MCP grounding regression passed; 56 existing tests plus the new test produced **56 passed, 1 failed** across 13 files.
- Failure: the original journey's tie-break request contains "cheaper"; `executeIntent` treats it as `comparisonMode=cheaper`, reaches `genie.ts:1290`, and asks for a comparison target instead of selecting highest rating with cheapest tie-break.
- Typecheck, lint, format check and production build passed. Real Gemini/MongoDB acceptance, deployment and publication were not run because the automated acceptance gate failed.

## Basic food-search accuracy gate - 2026-12-26

- Fixed the supplied repair's tie-break classification: `cheaper` is no longer treated as a cheaper-alternative comparison when it follows a tie/same-rating condition.
- Full suite now passes **57/57 across 13 files**; typecheck, lint, format and build pass.
- Real Gemini/MongoDB search journey was blocked before HTTP listen because Atlas returned `ERR_SSL_TLSV1_ALERT_INTERNAL_ERROR` and `ReplicaSetNoPrimary`. No mock fallback, TLS weakening, repeated retry, or search-result claim was made.
# Exact customer acceptance â€” 2026-12-26

- Replayed the required 14-turn Hyderabad/nonveg conversation with real Gemini and MongoDB on the restarted current workspace backend.
- Verified D0695 selection, cart quantities 1â†’2â†’1, read-only cart, detailed preview, explicit placement and tracking from authoritative state.
- Remaining limitations: open-ended recommendation relevance, four-result availability wording, refusal acknowledgement, and final real replay after the latest comparison-query preservation refinement.
- Release status: blocked; no deployment or submission.

# Targeted correction completion — 2026-12-26

- Real exact 14-turn replay completed after fixes; all five targeted issues passed with authoritative cart/order evidence.
- Full automated suite is 55/55; typecheck, lint and build passed.
- New transcript and JSON evidence artifacts are committed in `aaca746`.
- Deployment remains pending because no Git remote is configured in this checkout.

# Final minor correction and publication status — 2026-12-26

- Distinct-dish comparison and fresh-preview-after-refusal corrections are implemented and covered by tests.
- Representative images are deterministic ID-stable SVG data URIs: 120 restaurants and 3,000 dishes, with no computed duplicates.
- Public GitHub `main` is `4a0564b36a4f3709bd23892d35e6b18e4279aee6`; Render auto-deploy/public revision verification remains pending.

# Final root-cause correction — 2026-12-26

- Implemented focused fixes for restaurant-specific search identity, named cart-item resolution, stale cancellation recovery, negated read-only searches, and complete cart/dish/order response facts.
- Added 4 targeted orchestration regressions; focused suite passed 15/15 and full suite passed 61/61 across 13 files.
- Typecheck, lint, format check, and production build passed after the correction.
- Real local runtime restarted from the repaired source with Gemini and MongoDB. Health reported 120 restaurants and 3,000 dishes; real Gemini emitted `provider: gemini`, model `gemini-3.5-flash-lite`.
- Real restaurant-specific smoke passed: Gemini separated `Masala Point 100` from `Veg Dum Biryani`; MCP returned authoritative restaurant `R100` and six real dish records.
- No deployment was performed. Owner manual acceptance remains required for the full 29-message journey.
