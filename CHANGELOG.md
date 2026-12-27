# Changelog

All entries are chronological and describe verified workspace changes. No credentials or secrets are recorded here.

## 2026-12-26 - Phase 9 bonus foundations

- Added browser-native voice input/output with editable transcripts, opt-in speech synthesis, stop controls and English/Hindi locale choices.
- Added bounded Hinglish normalization for food, budget, diet and cart intent extraction without changing the persisted user message or backend authority.
- Added authenticated time-aware safe suggestions from real dataset records via `/api/suggestions`.
- Fixed the Vite proxy IPv6 `localhost` failure by targeting `127.0.0.1`; browser signup and real Gemini search recovered.
- Added Phase 9 regressions; full suite is now 40/40 passed. Group ordering and genuine token-delta streaming remain deferred.

## 2026-12-26 - Phase 8 core reliability

- Added MCP cart operations for quantity changes, removal, replacement and clear-cart while preserving exactly eight tools.
- Added restart-safe automatic order progression with Mongo conditional transitions and cancellation protection.
- Added natural-language cart and lifecycle regression coverage; full local suite now passes 36 tests.
- Improved Gemini follow-up context and verified a controlled real search -> add -> set-quantity smoke with no mock fallback.

## 2026-12-25 - Phase 7.1 GitHub publication preparation

- Verified GitHub CLI installation/authentication, repository availability and the targeted pre-publication secret scan. Public publication remains blocked pending dataset-rights confirmation and owner approval.

## 2026-12-24 - Phase 3.1 audit hardening

- Fixed the MCP high-value confirmation bypass by removing the self-asserted high-value boolean and requiring a server-issued approval nonce.
- Added regression coverage for the bypass attempt and successful nonce flow.
- Aligned REST/MCP search with authenticated profile safety and added MCP ETA filtering.
- Added Mongo domain persistence hooks, hydration/index setup, and transaction-backed checkout wiring.
- Recorded the conditional release verdict and external verification gaps in `AUDIT_REPORT.md`.

## 2026-12-24 - Phase 2 foundation implemented

- Added pinned TypeScript monorepo dependencies and lockfile.
- Added Express Commerce API, dataset loader, centralized deterministic safety policy, auth/profile, eval-token isolation, search/menu, carts, preview/approval/place, tracking, lifecycle, and cancellation.
- Added MongoDB Atlas dataset/persistence adapter with indexes and idempotent seed operations.
- Added React/Vite/Tailwind frontend foundation and production build configuration.
- Added five executable vertical-slice tests and verified a built-server localhost HTTP flow.
- Corrected a cancellation bug that previously fabricated `DELIVERED`; cancellation now preserves lifecycle status and records `cancelledAt`.
- MCP server, Genie agent, Atlas runtime wiring, deployment, and real-agent evaluations remain pending.
- Upgraded MongoDB driver to 7.10.1 and Zod to 4.6.7 after audit findings; production dependency audit now reports zero vulnerabilities.
- Added ESLint and Prettier configuration and verified both quality checks.

## 2026-12-24 - Continuity system established

- Added milestone continuity requirements to `AGENTS.md`.
- Created `HANDOFF.md` as the single consolidated project status report.
- Created this chronological `CHANGELOG.md`.
- Recorded the continuity requirement in `PROGRESS.md`, `DECISIONS.md`, `REQUIREMENTS_MATRIX.md`, and `WALKTHROUGH_GUIDE.md`.
- No application implementation, deployment, or publication was performed.

## 2026-12-24 - Phase 1 planning and readiness audit

- Initialized local Git and added workspace-safe `.gitignore`.
- Audited the supplied dataset: 120 restaurants, 3,000 dishes, and 40 intents.
- Created the Phase 1 architecture, dataset, requirements, evaluation, security, deployment, implementation, and walkthrough documents.
- Verified all 40 intents are individually represented in `EVAL_PLAN.md`.
- Documented six prompt-injection examples and dataset schema discrepancies.

## 2026-12-24 - Phase 0 environment verification

- Verified Python 3.13.1, pip 24.3.1, Node.js 22.12.0, npm 10.9.0, and Git 2.47.1.
- Verified the existing Python virtual environment and temporary file/terminal execution.
- Recorded the restricted-sandbox `ensurepip` limitation in `ENVIRONMENT_REPORT.md`.

## 2026-12-24 - Phase 3 MCP milestone

- Added and pinned the official MCP TypeScript SDK at 1.32.3.
- Added authenticated stateless Streamable HTTP `/mcp` with exactly eight mandatory tools and typed schemas/structured results.
- Added real SDK-client integration tests for initialization, tool discovery, bearer rejection, and allergen safety.
- Added fail-closed production persistence mode checks so production does not silently use `MemoryStore`.
- Verified 7 tests, typecheck, lint, formatting, build, seed validation, and zero production dependency vulnerabilities.
- Mongo-backed commerce runtime, Atlas transaction verification, MCP Inspector evidence, Genie, and deployment remain pending.

## 2026-12-24 - MongoDB Atlas environment prepared

- Created the ignored local `.env` from the existing template.
- Configured Mongo persistence mode and database name `twiggy_genie`.
- Generated a missing JWT authentication secret with a cryptographic random-number generator without exposing it.
- Added a private placeholder for the Atlas URI; no connectivity test was run.

## 2026-12-24 - MongoDB Atlas connectivity verified

- After private URI confirmation, Atlas `ping` and index setup passed for `twiggy_genie`.
- Mongo-mode server startup passed, including dataset seed/hydration and HTTP health response 200.
- Removed temporary verification files and logs; no secret values were exposed.

## 2026-12-24 - Phase 3.2 real Atlas release gate

- Added the reproducible `atlas:verify` harness; 19 real Atlas assertions passed with zero duplicate orders.
- Verified commit, rollback, confirmation consumption, cart clearing, cross-instance checkout, concurrent cart mutation protection, stale confirmation rejection, cancellation, and restart hydration.
- Fixed concurrent user upsert and post-transaction cart-version defects discovered by actual Atlas execution.
- Added MCP-only high-value approval stages through the existing `place_order` tool (`approve`, then `commit`) without reintroducing the boolean bypass.
- MCP Inspector verified authenticated HTTP discovery and `view_cart` invocation.

## 2026-12-25 - Phase 4 Genie vertical slice

- Added `GenieAgent` with a provider abstraction, deterministic offline provider, and optional OpenAI-compatible provider configuration.
- Added authenticated SSE `POST /api/chat` with conversation IDs, tool activity events, truthful errors, and user isolation.
- Agent operations use the official MCP client and existing eight-tool safety surface for search, cart, preview, approval, placement, tracking, and cancellation.
- Added functional React signup/login and chat UI with readable tool trace and explicit confirmation action.
- Added 2 Genie integration tests; full suite now passes 10 tests.
- Real-model evaluation, six-record injection matrix, preference memory, live tracking stream, public deployment, and 40-intent metrics remain pending.

## 2026-12-25 - Phase 4.1 free Gemini integration

- Added native Google Gemini function-calling provider support using the existing Genie provider abstraction.
- Selected `gemini-3.5-flash-lite` for the free-tier path; no paid billing or credits were enabled.
- Added bounded transient retries, rate-limit errors, token usage accounting, redacted/bounded external context, and fail-closed real-provider configuration.
- Added safe model-discovery script and configured the ignored local `.env` with a private key placeholder while preserving MongoDB/JWT settings.
- Verified typecheck, lint, formatting, 11 tests, production build, and diff whitespace. The 40-intent evaluation remains pending quota observation and evaluator implementation.
- After private key configuration, model discovery found 50 callable models and the real multi-turn smoke passed search, safe cart addition, preview, and explicit placement with four usage events.
- Corrected provider interoperability by canonicalizing Gemini diet values and normalizing unnecessary low-value approval stages server-side.

## 2026-12-25 - Phase 5 premium product experience

- Replaced the basic React shell with a responsive Twiggy Genie workspace for profile, discovery, chat, cart, checkout, orders, and tracking.
- Added real order history, profile-safe order-history recommendations, authenticated order lifecycle SSE, and Mongo conversation persistence hooks.
- Added product-experience tests for recommendations and owner-isolated tracking SSE; the suite now passes 13 tests.
- Browser-verified desktop/mobile journeys, cart budget errors, exact preview, explicit placement, tracking, and clean reload console behavior using deterministic mode.
- Targeted Atlas verification was attempted twice but blocked before assertions by TLS/ReplicaSetNoPrimary errors; no deployment or paid infrastructure was created.
- A separate real-provider browser smoke passed for signup and one Gemini-backed search request; the 40-intent evaluation remains deferred.
## 2026-12-25 - Phase 6 evaluation and agent hardening

- Fixed the observed multi-turn relevance failure by adding shared query-aware REST/MCP search, spelling/plural normalization, profile-city enforcement, current-turn constraint overrides, and stale-result clearing.
- Added regression coverage for biryani/biriyani, pizza no-match, dosa, paneer, spicy, dairy-free, Jain budget filtering, and preference switching.
- Added the adversarial security matrix and rate-limit/no-mutation regression; focused Phase 6 tests pass 15/15.
- Added reproducible deterministic/real evaluator and six-record injection harness with machine-readable results.
- Deterministic evaluation: 39/40 passed; one truthful failure is caused by no Biryani dish in Pune in the supplied dataset. Injection harness: 6/6 passed.
- Real Gemini pilot completed with a targeted retry after a generic-query normalization defect; broad real evaluation remains free-quota gated.
## 2026-12-25 — Phase 6.1 real evaluation and hardening

- Added shared Gemini request budgeting, 10-second pacing, process locking and resumable intent checkpoints.
- Executed all 40 real Gemini intents and all six real prompt-injection records.
- Added backend ambiguity clarification and regression coverage for “something nice” and “make it two.”
- Recorded Atlas TLS handshake blocker without weakening security or enabling fallback.
## 2026-12-25 — Phase 6.2 runtime acceptance

- Verified Atlas 19/19 checks with zero duplicate orders after the current IP allowlist update.
- Restarted the real MongoDB/Gemini backend; health returned HTTP 200 with 120 restaurants and 3,000 dishes.
- Verified a fresh Jain/Bengaluru/₹500 browser conversation through Gemini and authenticated MCP search.
## 2026-12-25 — Phase 7.0 deployment preparation

- Added production `npm start`, dynamic host/port binding, SPA serving, graceful shutdown, production fail-closed validation and chat rate limiting.
- Added `render.yaml` and `DEPLOYMENT_GUIDE.md` for the zero-budget Render deployment candidate.
- Rehearsed compiled production server, health, eval-token, MCP discovery and real Gemini/MCP SSE interaction locally.

## 2026-12-25 — Phase 7.2.2 public deployment acceptance

- Accepted the live Render deployment at `https://twiggy-genie-j7xc.onrender.com` with MongoDB health, dataset counts, authentication, evaluator isolation, MCP discovery and safety evidence.
- Fixed MCP `add_to_cart` to await Mongo persistence, preventing a stale Mongo checkout snapshot after a successful cart mutation.
- Verified public real Gemini search → cart → preview → explicit placement, tracking, cancellation, cross-user isolation and order SSE. Test order was cancelled after verification.
-
## 2026-12-26 — Phase 10 product repair

- Added conservative typo-tolerant search, structured result-set follow-ups and quantity-aware cart decrement.
- Fixed duplicate chat failure presentation, profile-driven Discover defaults and raw catalogue-description rendering.
- Added Phase 10 regression coverage; full local suite is now 42/42.
-
## 2026-12-26 — Phase 10.1 final product acceptance

- Added Discover quantity controls synchronized with authoritative cart state and sidebar count.
- Added explicit cross-restaurant replacement choice with server validation.
- Corrected stale-coordinate ETA behavior and enabled fresh-conversation latest-order tracking.
- Public contract checks and local final quality gate recorded: 43/43 tests passed.

## 2026-12-26 — Phase 11 conversational intelligence repair

- Created a 150-scenario, 50-category customer conversation catalogue.
- Persisted comparison selections so “show the cheapest” followed by “add it” adds the actual cheapest dish.
- Added authenticated conversation hydration for navigation, refresh and Mongo-backed continuity with user isolation.
- Preserved structured MCP failure reasons and added regressions; full suite increased to 45/45.
- Dataset-safe public deployment `d6324fe` verified Live with HTTP 200 MongoDB health, fresh evaluator-token creation, conversation persistence and real Gemini search → cheapest → add-it smoke.
- Expired profile sessions now recover to sign-in instead of leaving the application on an indefinite loading screen; post-fix suite remains 45/45.

## 2026-12-26 — Phase 11.1 customer catalogue

- Added resumable deterministic/real customer catalogue evaluator with tool, argument, latency, request and persisted-state evidence.
- Executed all 150 rows deterministically and 50 unique rows with real Gemini; preserved incomplete real coverage and failed-row evidence.
- Fixed vague-craving and incomplete-budget clarification and quantity-one removal semantics.
- Full local quality gate now passes 46/46 tests, typecheck, lint, format and production build.

## 2026-12-26 — Phase 12A independent forensic audit

- Added INDEPENDENT_AGENT_AUDIT.md as a read-only diagnosis of the live eight-turn customer failure.
- Reproduced the wrong-paneer mutation and remove-only replacement through captured public SSE, and documented evaluator validity gaps.
- No application implementation, deployment, dependency, dataset or model configuration was changed.
## 2026-12-26 — Phase 12B agent orchestration rewrite

- Added typed constraint parsing and stable result-set provenance for multi-turn customer requests.
- Added exact dish identity resolution for alternatives, ranking, positions, corrections, quantity, removal and replacement.
- Made single-line cross-restaurant replacement atomic through MCP and preserved the cart on invalid replacement.
- Removed duplicate Gemini current-message context and stale contextual action fallbacks.
- Strengthened catalogue evaluator setup/target separation, cart arithmetic checks and actual order-count evidence.
- Verified 49 tests across 12 files, typecheck, lint, format check, build and a 3/3 deterministic evaluator smoke. Real evaluation and deployment remain pending.
## 2026-12-26 — Phase 12C real Gemini acceptance

- Ran the rewritten local MongoDB/Gemini backend through 25 bounded real-provider turns with plan override evidence.
- Confirmed the original exact identity path and zero observed wrong-item, unauthorized-order or safety violations.
- Found unseen semantic failures where deterministic residual query parsing overrode better Gemini proposals.
- Added targeted negated-mutation and price-bound corrections with 6 deterministic orchestration tests passing.
- Release verdict: **FUNDAMENTAL ARCHITECTURAL ISSUE REMAINS**; no deployment performed.
## 2026-12-26 — Phase 12D structured semantic execution boundary

- Added structured `interpret_customer_request` intent, backend validation/entity resolution, clear support and controlled boundary tests.
- Detached Gemini execution from regex-derived overrides. Real acceptance remains blocked by quota; no deployment performed.
## 2026-12-26 — Phase 12E release acceptance

- Probed real Gemini once; quota was available.
- Stopped real acceptance after a negated customer instruction caused an actual D0091 cart mutation.
- Added raw-text negation enforcement and provider-adversarial regression coverage. No deployment performed.
## 2026-12-26 — final product recovery

- Restarted and verified the current local MongoDB/real-Gemini runtime.
- Verified cart, quantity, negation, checkout, tracking and cancellation journey.
- Added final acceptance report; deployment remains blocked by unresolved semantic relevance failures.
# 2026-12-26 â€” Exact customer acceptance

- Replayed the mandatory 14-turn real-Gemini customer conversation against the restarted MongoDB-backed local runtime.
- Added authoritative cart/preview item summaries, structured cheaper comparison validation, and prior-result query preservation.
- Release remains blocked; no deployment performed.

# 2026-12-26 — targeted customer corrections

- Fixed five reproduced customer issues: open recommendations, short result-count disclosure, budget-safe quantity changes, strict cheaper alternatives, and refusal/no-order handling.
- Added complete before/after transcript and authoritative JSON evidence.
- No public deployment performed because the checkout has no configured Git remote.

# 2026-12-26 - final production handoff

- Re-verified public root, health, real Gemini SSE, eval-token isolation, and authenticated/unauthenticated MCP behavior.
- Added public transcript/state evidence, competition submission matrix, source walkthrough, interview guide, 50-question bank and two-hour study plan.
- Recorded public partial/not-run cases explicitly; no competition entry was submitted.

# 2026-12-26 - grounding repair package verification

- Applied the supplied `ai-agent-grounding.patch` from `D:\Portfolio\Twiggy-AI-Fix` after a clean `git apply --check`.
- New Phase 13 result-grounding test passed, but the existing original-journey regression exposed a tie-break/cheaper comparison defect at `apps/server/src/genie.ts` lines 968 and 1290.
- Typecheck, lint, format and build passed; real Gemini acceptance and deployment were deliberately not run.

# 2026-12-26 - basic food-search gate

- Corrected generic tie-break wording so "same rating, pick the cheaper one" selects by rating then price instead of invoking cheaper-alternative comparison.
- Automated suite passed 57/57. Real search execution was blocked by MongoDB Atlas TLS/replica-set failure before the server listened.

# 2026-12-26 — final root-cause correction

- Added independent restaurant constraints and authoritative restaurant filtering.
- Fixed named cart quantity resolution and stale cancellation recovery.
- Preserved read-only searches when the customer forbids cart mutation.
- Added restaurant, line-total, diet/allergen, and order-total response facts.
- Added four targeted regressions; all 61 automated tests pass.
