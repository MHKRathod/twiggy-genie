# Twiggy Genie

Twiggy Genie is the India AI Open Round 2 project: order food from an AI assistant over an authenticated MCP server.

## Current status

Phase 3.2 real Atlas verification is complete with a conditional release verdict. The deterministic Commerce API, authenticated official-SDK MCP endpoint, safety engine, auth, carts, confirmations, order lifecycle, Mongo runtime wiring, seed validation, frontend shell, real Atlas transaction/concurrency/restart checks, and MCP Inspector verification pass. Genie, deployment, full adversarial matrix, and real-agent evaluations remain pending.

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

Run the complete adversarial matrix and public deployment smoke checks. Begin Genie only after those gates pass. See `AUDIT_REPORT.md` for the evidence boundary.

