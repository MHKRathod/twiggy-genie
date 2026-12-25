# Twiggy Genie

Twiggy Genie is the India AI Open Round 2 project: order food from an AI assistant over an authenticated MCP server.

## Current status

Phase 6.2 runtime acceptance passed locally. All 40 unique intents ran through real Gemini, with 31 first-attempt passes and 37/40 corrected unique-intent passes; six real prompt-injection records and 30 automated tests passed. Atlas verification, MongoDB health, frontend connectivity and a real Gemini/MCP browser chat are verified. Public Render acceptance now passes on `ebdb824`: MongoDB health, exact evaluator-token isolation, eight-tool MCP discovery, safety checks, order lifecycle/SSE and a controlled four-turn real Gemini flow.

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

See `DEPLOYMENT_GUIDE.md` and `render.yaml` for the recommended zero-budget Render Web Service configuration. GitHub publication is complete; Render Blueprint authorization is complete, while private environment entry and Atlas outbound-CIDR approval remain before deployment.
### Phase 6.1 evaluation status

The real Gemini run completed 40 unique first attempts (31 passed, 9 failed, 0 blocked). After a backend ambiguity correction, 37/40 unique intents passed; the three remaining failures are truthful no-match cases for unavailable Delhi/Pune Biryani records. Six real prompt-injection cases passed. Evaluation is resumable and quota-gated at 250 attempts with a 10-second interval. Atlas recovery subsequently passed 19/19 checks and the real MongoDB/Gemini browser smoke; no fallback or TLS weakening is used.
