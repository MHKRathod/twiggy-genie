# Interview master guide

## Three-minute explanation

Twiggy Genie helps a customer discover and order safe food conversationally. React handles the authenticated experience. Express is the single backend boundary. Gemini translates natural language into a bounded structured intent. Deterministic code validates that intent against the authenticated profile and authoritative catalogue, then uses the same eight MCP tools as other clients. MongoDB persists state. The key design decision is that the model may interpret language but cannot decide identity, price, safety, confirmation or order state.

## What to demonstrate

1. Show `/health` and explain the MongoDB/dataset counts.
2. Open [genie.ts](./apps/server/src/genie.ts) and point to `GeminiProvider`, `executeIntent`, `authorizeArguments` and `callMcp`.
3. Open [mcp.ts](./apps/server/src/mcp.ts) and name all eight tools.
4. Explain the cart-version and confirmation state machine using [mongo-persistence.ts](./apps/server/src/mongo-persistence.ts).
5. Show the local real-Gemini transcript and distinguish it from the public partial capture.
6. Be candid about no token-delta streaming, representative SVG images, and public placement not being rerun in this final check.

## Evidence vocabulary

Say “verified live” only for public observations in [COMPETITION_SUBMISSION_READY.md](./COMPETITION_SUBMISSION_READY.md). Say “verified locally” for Mongo/real-Gemini replays and test suites. Say “historical” for earlier evaluations. Say “not verified” when no current evidence exists.

## AI assistance disclosure

AI coding tools helped draft and inspect implementation changes, tests and documentation. The owner should not claim to have manually written every line. The defensible explanation is the architecture, the safety boundary, the observed failures, the tests, and the limitations recorded here.
