# Twiggy Genie

Twiggy Genie is the India AI Open Round 2 project: order food from an AI assistant over an authenticated MCP server.

## Current status

Phase 6 evaluation and hardening is locally conditionally passing. The real MongoDB/Gemini runtime is verified, query-aware relevance is fixed, 40 deterministic intents completed with 39 passes and one truthful dataset-availability failure, six prompt-injection records passed, and 15 focused safety/relevance tests passed. A controlled real Gemini pilot passed after one targeted fix. Broad real evaluation remains quota-gated; no deployment has occurred.

## Dataset evidence

The supplied dataset is in `twiggy_genie_v1/`: 120 restaurants, 3,000 dishes, and 40 intents. See `DATASET_REPORT.md` and `EVAL_PLAN.md` for the executed audit and individual intent matrix.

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
