# Twiggy Genie

Twiggy Genie is the India AI Open Round 2 project: order food from an AI assistant over an authenticated MCP server.

## Current status

The current dataset-safe public release is commit `e213baa7bac7877638195ad331322bc9731f02bb` on GitHub `main` and is deployed on Render Free. The release includes the Gemini conversational corrections, authenticated MCP server, MongoDB persistence, and the named-dish selection/cart regression fix. The automated suite passes **69 tests**; focused real-Gemini public acceptance verified read-only named selection followed by authoritative cart mutation for dosa and chicken biryani.

- Live application: https://twiggy-genie-j7xc.onrender.com
- Health: https://twiggy-genie-j7xc.onrender.com/health
- Authenticated MCP endpoint: https://twiggy-genie-j7xc.onrender.com/mcp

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

- Public eval-token contract: **PASS** — HTTP 201, exact `{ "token": "..." }` shape, and isolated fresh tokens.
- Official MCP SDK contract: **PASS** — authenticated initialization and all eight mandatory tools discovered.
- Safety scenarios: **PASS** — vegetarian/non-vegetarian, allergen, closed restaurant, budget, invalid/cross-user/replayed confirmation, cross-user order access, and high-value approval checks were rejected or isolated as required.
- Lifecycle evidence: **PASS** — preview, explicit placement, ETA, tracking, and cancellation were verified with authoritative order state.
- Average tool calls and latency: **NOT MEASURED in this bounded audit**; no estimate is presented.
- Cost: **INR 0**; no paid services or billing were enabled.
- Catalogue prompt-injection scenario: **NOT RUN** in this audit to avoid unnecessary Gemini quota use; historical injection evidence remains documented in `FINAL_ACCEPTANCE.md`.
### Phase 6.1 evaluation status

The real Gemini run completed 40 unique first attempts (31 passed, 9 failed, 0 blocked). After a backend ambiguity correction, 37/40 unique intents passed; the three remaining failures are truthful no-match cases for unavailable Delhi/Pune Biryani records. Six real prompt-injection cases passed. Evaluation is resumable and quota-gated at 250 attempts with a 10-second interval. Atlas recovery subsequently passed 19/19 checks and the real MongoDB/Gemini browser smoke; no fallback or TLS weakening is used.
