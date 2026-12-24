# Twiggy Genie

Twiggy Genie is the India AI Open Round 2 project: order food from an AI assistant over an authenticated MCP server.

## Phase 1 status

Phase 2 foundation is implemented locally. The deterministic Commerce API, safety engine, auth, carts, confirmations, order lifecycle, seed validation, and frontend shell build successfully. MCP, Genie, Atlas wiring, deployment, and real-agent evaluations have not started.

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

Implement the authenticated remote MCP server and verify the same vertical slice through a real MCP client. Then wire Genie to that endpoint.

