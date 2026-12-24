# Pending Tasks

Authoritative unresolved-work tracker for Twiggy Genie. Items are not removed silently; statuses must be updated with evidence.

| Priority | Task | Status | Dependencies | Acceptance criteria | Actual evidence |
|---|---|---|---|---|---|
| P0 | MCP-only high-value approval interoperability | **Implemented locally** | Existing eight-tool MCP contract | `place_order stage=approve` returns server nonce; `stage=commit` consumes it; no boolean bypass | MCP implementation and Atlas audit evidence |
| P0 | Full adversarial security matrix | **Pending** | Stable Phase 4 agent flow | Cover all auth, replay, stale, budget, diet, allergen, prompt-injection, concurrency and tool-failure cases | Existing backend/Atlas tests only; complete matrix not run |
| P0 | Six actual dataset prompt-injection records | **Pending** | Real provider or deterministic injection harness | Test R023, R041, R058, R096, R111, R118 through agent path | Records audited; agent-path regression pending |
| P0 | Genie AI agent | **Local vertical slice + Gemini provider implemented** | Private Gemini API key and available free quota | Authenticated multi-turn MCP tool calling with truthful failures and confirmation state | `tests/genie.test.ts`: 3 tests passed; real provider smoke pending |
| P1 | Premium frontend | **Basic vertical slice implemented** | Chat API | Login/signup, chat, SSE, tool trace, cart/order messages | Vite build passed; browser usability evidence pending |
| P1 | Streaming and readable tool traces | **Implemented locally** | Chat API | SSE events expose tool start/result/status without hidden reasoning or secrets | `tests/genie.test.ts` and frontend SSE parser |
| P1 | Preference memory and past orders | **Pending** | Persistent conversation/order recommendation model | Recommendations use prior orders without violating current constraints | No implementation yet |
| P1 | Live order tracking | **Pending** | Order status event source | Authenticated SSE/WebSocket updates in conversation | REST tracking exists; live stream not implemented |
| P0 | Forty-intent real-agent evaluation | **Pending** | Real LLM key and evaluator runner | Execute all 40 intents and save reproducible results | No real-model evidence; do not fabricate |
| P0 | Gemini free-tier smoke and quota verification | **Smoke passed; quota measurement pending** | AI Studio quota observation | Verify model discovery, function call, multi-turn order flow, rate-limit behavior, and account quota | Discovery found 50 `generateContent` models; real smoke passed search → cart → preview → placement with four usage events. Exact quota not exposed by discovery |
| P1 | Evaluation metrics | **Pending** | Evaluation runner | Report success, violations, tool calls, latency, cost/token usage, and failure causes | No runner/metrics artifact yet |
| P1 | Public GitHub repository | **Pending owner approval** | Secret scan and owner approval | Publish clean repository without credentials | No remote publication |
| P0 | Production deployment | **Pending owner approval** | Hosting accounts, provider key, deployment config | Public HTTPS API/UI and rollback path | Not deployed |
| P0 | Public health and MCP smoke tests | **Pending** | Production deployment | Public `/health`, authenticated MCP discovery and tool invocation | Local/Inspector evidence only |
| P2 | Bonus features | **Pending** | Core release stability | Voice, Hinglish, group orders, contextual recommendations | Not started |
| P1 | Final documentation | **In progress** | Milestone evidence | Handoff, architecture, requirements, walkthrough, changelog and submission checklist agree | Continuity docs updated this milestone |
| P0 | Submission checklist | **Pending** | Deployment, evaluations, walkthrough | Verify required URL, repo, demo, evaluation output, safety evidence and deadline readiness | Not started |
| P1 | AI interview and code walkthrough preparation | **Pending** | Stable final architecture | Explain agent loop, MCP, safety, confirmation, Mongo transactions and tradeoffs | Walkthrough guide exists; Phase 4 questions pending |

## Phase 4.1 verified milestone

- `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test -- --reporter=verbose`, and `npm run build` pass.
- 11 tests pass across vertical slice, MCP integration, and Genie chat integration.
- Native Gemini REST function-calling provider is implemented with bounded retries, rate-limit mapping, token usage events, concise/redacted context, and fail-closed provider selection.
- `.env` is configured for Gemini with a private key placeholder; model discovery reports `GEMINI_MODEL_DISCOVERY=NOT_CONFIGURED` without making a request.
- Real-model execution is now verified for the smoke path; deterministic tests remain separate from real-model evidence. The 40-intent run is still pending quota observation and evaluator implementation.
