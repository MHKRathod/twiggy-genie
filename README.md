# Twiggy Genie

Twiggy Genie is the India AI Open Round 2 project: order food from an AI assistant over an authenticated MCP server.

## Current status

Phase 10.1 final acceptance is deployed on public commit `2a0c1af` after dataset-excluded publication. Verification includes **43 automated tests**, browser-native voice controls, typo-tolerant search, structured conversational follow-ups, Discover quantity controls, explicit cross-restaurant replacement, automatic lifecycle progression, MongoDB production health, and controlled real Gemini search/cart journeys with no mock fallback. Historical evaluation evidence remains 31/40 first-attempt and 37/40 corrected unique intents; no fresh 40/40 claim is made.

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

See `FINAL_ACCEPTANCE.md` for the Phase 10.1 evidence, deployed checkpoint, limitations and submission-readiness verdict.
### Phase 6.1 evaluation status

The real Gemini run completed 40 unique first attempts (31 passed, 9 failed, 0 blocked). After a backend ambiguity correction, 37/40 unique intents passed; the three remaining failures are truthful no-match cases for unavailable Delhi/Pune Biryani records. Six real prompt-injection cases passed. Evaluation is resumable and quota-gated at 250 attempts with a 10-second interval. Atlas recovery subsequently passed 19/19 checks and the real MongoDB/Gemini browser smoke; no fallback or TLS weakening is used.
