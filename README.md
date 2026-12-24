# Twiggy Genie

Twiggy Genie is the India AI Open Round 2 project: order food from an AI assistant over an authenticated MCP server.

## Current status

Phase 5 premium product experience is implemented locally with a conditional release verdict. The deterministic Commerce API, authenticated official-SDK MCP endpoint, safety engine, auth, carts, confirmations, order lifecycle, Mongo runtime wiring, prior Atlas transaction/concurrency/restart checks, MCP Inspector verification, authenticated SSE chat API, real Gemini MCP-client smoke flow, responsive React workspace, order history, profile-safe recommendations, and authenticated order tracking SSE pass locally. The new Atlas persistence verification is temporarily blocked by external TLS/primary-selection errors; 40-intent evaluation, full adversarial matrix, and public deployment remain pending.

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

## Next milestone

Restore Atlas connectivity and rerun the affected verification, then run the 40-intent evaluation and six-record injection matrix before public deployment smoke checks. See `PENDING_TASKS.md` for the authoritative tracker.
