# Two-hour interview study plan

## 0–20 minutes: product and flow

Read the first sections of [SOURCE_CODE_WALKTHROUGH.md](./SOURCE_CODE_WALKTHROUGH.md). Explain the request trace aloud: browser → JWT API → conversation → Gemini intent → validation → MCP → policy/store/Mongo → SSE. Memorize the eight tool names and the difference between search, cart mutation, preview and placement.

## 20–45 minutes: backend safety

Open [policy.ts](./apps/server/src/policy.ts), [app.ts](./apps/server/src/app.ts), [store.ts](./apps/server/src/store.ts) and [mcp.ts](./apps/server/src/mcp.ts). Practice explaining user ownership, diet/allergens, server pricing, cart versions and stable errors.

## 45–70 minutes: Mongo and checkout

Open [mongo-persistence.ts](./apps/server/src/mongo-persistence.ts) and [ARCHITECTURE.md](./ARCHITECTURE.md). Draw the confirmation state machine. Explain why preview is not consent, why checkout re-reads state, and why a transaction prevents duplicate/stale orders.

## 70–95 minutes: Gemini and failures

Open [genie.ts](./apps/server/src/genie.ts), then review the eight fixes in the walkthrough. Explain the previous competing interpretation problem, structured intent, negation, budget guard, cheaper comparison, result deduplication and refusal invalidation.

## 95–110 minutes: frontend and deployment

Read [main.tsx](./apps/web/src/main.tsx), [render.yaml](./render.yaml), [README.md](./README.md). Explain same-origin deployment, SSE, conversation persistence, voice controls and representative images. Do not call SVGs photographs.

## 110–120 minutes: rehearsal

Answer the first 15 questions in [INTERVIEW_QUESTIONS_AND_ANSWERS.md](./INTERVIEW_QUESTIONS_AND_ANSWERS.md) aloud, then the questions about safety, evaluation and limitations. Finish by stating exactly what is live, local-only and unverified.
