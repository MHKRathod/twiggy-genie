# Twiggy Genie

Twiggy Genie is the India AI Open Round 2 project: order food from an AI assistant over an authenticated MCP server.

Technology stack: React/Vite/Tailwind frontend, Node.js 22 + Express backend, Gemini structured planning, official MCP TypeScript SDK, MongoDB Atlas persistence, Zod contracts, and Vitest/ESLint/Prettier tooling.

## Current status

The current dataset-safe public documentation release is commit `841a3d5d7bca4151c81ef2670c300d14af4fc848` on GitHub `main`; the application code checkpoint is `e213baa7bac7877638195ad331322bc9731f02bb` and is deployed on Render Free. The release includes the Gemini conversational corrections, authenticated MCP server, MongoDB persistence, and the named-dish selection/cart regression fix. The automated suite passes **69 tests**; focused real-Gemini public acceptance verified read-only named selection followed by authoritative cart mutation for dosa and chicken biryani.

- Live application: https://twiggy-genie-j7xc.onrender.com
- Health: https://twiggy-genie-j7xc.onrender.com/health
- Authenticated MCP endpoint: https://twiggy-genie-j7xc.onrender.com/mcp

## Bonus features (verified)

- **Voice ordering UI:** The live frontend exposes microphone input, an `en-IN` speech-language selector, editable transcription, and optional spoken replies. Browser Web Speech API support and microphone permission are required; physical microphone hardware execution was **not tested in this audit**. Text chat remains available as the fallback.
- **Hinglish ordering:** A live real-Gemini request, `Bhai, 300 rupaye ke andar kuch veg khana batao`, produced a structured search for Bengaluru vegetarian dishes with a ₹300 maximum, executed `search_restaurants`, and returned catalogue-backed dishes. To try it, create or log into an account, set a city and vegetarian profile, then send a Hinglish request such as `Bhai, chicken biryani dikhao` (subject to the profile's dietary policy).
- **Preference memory:** Account preferences (city, diet, allergens and budget) are persisted and supplied to recommendations. A live authenticated Jain profile with a peanut exclusion and ₹500 budget returned six safe recommendation records; judges can save those preferences, reload, and confirm recommendations omit ineligible dishes.
- **Time-aware recommendations:** The authenticated `/api/suggestions?timezone=Asia%2FKolkata` route returned six profile-safe suggestions and the current meal period (`dinner`) in the live check. Judges can open the signed-in app at different times or use the selected timezone and inspect the suggestions banner.
- **Known limits:** This audit did not verify physical microphone capture, Telugu speech, group ordering, or weather-based recommendations. No claim is made for those features.

## Dataset evidence

The local development dataset is in `twiggy_genie_v1/`: 120 restaurants, 3,000 dishes, and 40 intents. Dataset-safe public releases omit those files and run `npm run dataset:setup` to download the organizer archive, verify its SHA-256 and validate its integrity before startup/deployment.

## Project documents

- `PROJECT_SPEC.md` — requirements and acceptance criteria.
- `ARCHITECTURE.md` — components, data model, flows, and state machines.
- `REQUIREMENTS_MATRIX.md` — requirement-to-test/deployment traceability.
- `IMPLEMENTATION_PLAN.md` — critical path and completion gates.
- `SECURITY_TEST_PLAN.md` — hidden-test and adversarial cases.
- `DEPLOYMENT_PLAN.md` — topology, health checks, rollback, and owner inputs.
- `WALKTHROUGH_GUIDE.md` — beginner-friendly explanation and interview questions.
- `PROGRESS.md` and `DECISIONS.md` — evidence and assumptions.

## Evaluation commands

- `npx tsx scripts/evaluate.ts --mode=deterministic --output=evaluation-results/deterministic.json`
- `npx tsx scripts/evaluate.ts --mode=real --ids=1,2,3 --output=evaluation-results/real-pilot.json`
- `npx tsx scripts/injection-evaluation.ts`

Real mode loads the existing private `.env`, refuses mock fallback, and must only be run within verified free-tier quota. See `EVAL_REPORT.md` and `PENDING_TASKS.md` for the current gate.

## Local setup and evaluator access

Requirements: Node.js `22.12.0`, npm, and a MongoDB Atlas replica-set deployment for production-mode transactions.

```bash
git clone https://github.com/MHKRathod/twiggy-genie.git
cd twiggy-genie
npm ci
copy .env.example .env       # PowerShell; use cp on macOS/Linux
npm run dataset:setup
npm run typecheck
npm test
npm run lint
npm run format:check
npm run build
```

Set the values in `.env` from `.env.example`; never commit `.env`. Production requires `PERSISTENCE=mongodb`, `MONGODB_URI`, `LLM_PROVIDER=gemini`, `LLM_API_KEY`, `LLM_MODEL`, and `JWT_SECRET`. `npm run dev:server` and `npm run dev:web` start local development; `npm start` runs the compiled production server after `npm run build`.

For an isolated evaluator account, call:

```bash
curl -X POST https://twiggy-genie-j7xc.onrender.com/api/eval/token \
  -H "Content-Type: application/json" \
  -d '{"city":"Hyderabad","diet":"nonveg","allergens":[],"budget":1000}'
```

The response is exactly `{ "token": "<short-lived-token>" }`. Send that token as `Authorization: Bearer <token>` to the authenticated MCP endpoint `https://twiggy-genie-j7xc.onrender.com/mcp` using the official MCP SDK. The eight mandatory tools are `search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, and `cancel_order`.

For manual UI testing, open the live application, choose **Create account**, enter a test email/password and the requested city, diet, address, budget and allergen profile, then log in with that test account. Do not use or publish owner credentials; isolated evaluator tokens are preferred for automated checks.

## Submission feature status

- **Mandatory:** authenticated food search, menu lookup, cart mutation, preview, explicit checkout, tracking, cancellation, MongoDB persistence, and server-side diet/allergen/budget/ownership enforcement are implemented and covered by the recorded tests.
- **Good-to-have:** preference memory, profile-safe recommendations, time-aware suggestions, Hinglish normalization, ETA/order lifecycle, and voice UI are available as documented in the bonus section above.
- **Bonus limitations:** physical microphone hardware, Telugu speech, group ordering, weather integration, and genuine token-delta streaming were not verified or are deferred. Voice has only been verified as an available browser UI path.

## AI usage log

- **Gemini:** real provider for bounded semantic intent planning and live customer acceptance; deterministic tests never stand in for real-provider evidence.
- **Codex and ChatGPT:** used during development to inspect source, implement reviewed changes, run tests, audit security/release state, and prepare documentation; they are not runtime dependencies.
- The backend remains authoritative for identity, prices, safety, confirmations, cart versions, and order state. No credentials or reusable private tokens are documented.

## Deployment preparation

See `DEPLOYMENT_GUIDE.md` and `render.yaml` for the zero-budget Render Web Service configuration. GitHub publication and focused Phase 9 public acceptance are complete on the existing Render Free/Oregon service. No billing or paid service is required.

## AI usage log

- Gemini is used as a bounded semantic planner for food search, cart mutations and conversational follow-ups.
- Deterministic backend policy and authenticated MCP tools remain authoritative for identity, diet, allergens, budgets, prices, confirmations and orders.
- Production mode fails closed if Gemini is unavailable; it never silently switches to the deterministic provider.
- Free-tier operation is maintained at INR 0; no paid APIs or billing are required.

## Final acceptance

See `FINAL_PRODUCT_ACCEPTANCE.md` and `FINAL_ACCEPTANCE.md` for the available evidence, deployed checkpoint, limitations and submission-readiness details. Real Gemini quota limits mean no claim is made for a broad fresh evaluation beyond the recorded acceptance journeys.

## Phase 11 evidence

- Final dataset-safe public checkpoint `e213baa` is Live on Render. Public real Gemini verified: search → named dish selection without mutation → “Add that to my cart” using the persisted authoritative dish ID, with MongoDB cart persistence.

- [Customer conversation matrix](CUSTOMER_CONVERSATION_TEST_MATRIX.md): 150 scenarios across 50 categories.
- [Conversational intelligence report](CONVERSATIONAL_INTELLIGENCE_REPORT.md): root causes, repairs and actual evidence.
- The release preserves the zero-budget policy, fails closed when Gemini or MongoDB configuration is unavailable, and does not include organizer dataset files, credentials, `.env` files, or local generated artifacts.

### Final hidden-test readiness metrics

- Final public audit: **17 checks passed** across the token contract, MCP SDK, safety matrix, lifecycle, isolation, and documentation/runtime checks; prompt-injection was not rerun in this bounded audit.
- Public eval-token contract: **PASS** — HTTP 201, exact `{ "token": "..." }` shape, and isolated fresh tokens.
- Official MCP SDK contract: **PASS** — authenticated initialization and all eight mandatory tools discovered.
- Safety scenarios: **PASS** — vegetarian/non-vegetarian, allergen, closed restaurant, budget, invalid/cross-user/replayed confirmation, cross-user order access, and high-value approval checks were rejected or isolated as required.
- Lifecycle evidence: **PASS** — preview, explicit placement, ETA, tracking, and cancellation were verified with authoritative order state.
- Average tool calls and latency: **NOT MEASURED in this bounded audit**; no estimate is presented.
- Cost: **INR 0**; no paid services or billing were enabled.
- Catalogue prompt-injection scenario: **NOT RUN** in this audit to avoid unnecessary Gemini quota use; historical injection evidence remains documented in `FINAL_ACCEPTANCE.md`.
### Phase 6.1 evaluation status

The real Gemini run completed 40 unique first attempts (31 passed, 9 failed, 0 blocked). After a backend ambiguity correction, 37/40 unique intents passed; the three remaining failures are truthful no-match cases for unavailable Delhi/Pune Biryani records. Six real prompt-injection cases passed. Evaluation is resumable and quota-gated at 250 attempts with a 10-second interval. Atlas recovery subsequently passed 19/19 checks and the real MongoDB/Gemini browser smoke; no fallback or TLS weakening is used.
