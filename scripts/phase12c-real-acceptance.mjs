import { mkdirSync, writeFileSync } from "node:fs";

const baseUrl = process.env.PHASE12C_BASE_URL ?? "http://127.0.0.1:3012";
const output = process.env.PHASE12C_OUTPUT ?? "evaluation-results/phase12c-real-acceptance.json";
const evidence = [];

async function json(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, options);
  const body = await response.json().catch(() => undefined);
  return { response, body };
}

async function token(profile) {
  const result = await json("/api/eval/token", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(profile),
  });
  if (!result.response.ok) throw new Error(`TOKEN_${result.response.status}`);
  return result.body.token;
}

function parseEvents(text) {
  const events = [];
  let type = "";
  for (const line of text.split(/\r?\n/)) {
    if (line.startsWith("event:")) type = line.slice(6).trim();
    if (line.startsWith("data:")) {
      try {
        events.push({ type, ...JSON.parse(line.slice(5).trim()) });
      } catch {
        // Ignore malformed/incomplete frames; the HTTP response remains evidence.
      }
    }
  }
  return events;
}

async function state(auth) {
  const headers = { authorization: `Bearer ${auth}` };
  const [cart, orders, conversation, profile] = await Promise.all([
    json("/api/cart", { headers }),
    json("/api/orders", { headers }),
    json("/api/conversations/latest", { headers }),
    json("/api/profile", { headers }),
  ]);
  return {
    cart: cart.body?.cart,
    orders: orders.body?.orders ?? [],
    conversation: conversation.body?.conversation,
    profile: profile.body?.profile,
  };
}

async function turn(session, message, label) {
  const before = await state(session.auth);
  const response = await fetch(`${baseUrl}/api/chat`, {
    method: "POST",
    headers: { authorization: `Bearer ${session.auth}`, "content-type": "application/json" },
    body: JSON.stringify({ message, ...(session.conversationId ? { conversationId: session.conversationId } : {}) }),
  });
  const text = await response.text();
  const events = parseEvents(text);
  session.conversationId = events.find((event) => event.type === "done")?.conversationId ?? session.conversationId;
  const after = await state(session.auth);
  const plan = events.find((event) => event.type === "plan_evidence");
  const toolResult = events.filter((event) => event.type === "tool_result").at(-1);
  const toolStarted = events.filter((event) => event.type === "tool_started").at(-1);
  const errors = events.filter((event) => event.type === "error");
  const row = {
    label,
    message,
    conversationId: session.conversationId,
    httpStatus: response.status,
    provider: events.find((event) => event.type === "usage")?.provider,
    providerIntent: plan?.providerIntent,
    finalPlan: plan?.finalPlan,
    overridden: plan?.overridden,
    tool: toolStarted?.tool,
    mcpArguments: toolStarted?.arguments,
    toolResult: toolResult?.result,
    errors,
    assistant: events.filter((event) => event.type === "assistant_message").at(-1)?.content ?? "",
    before: { cart: before.cart, orders: before.orders.length },
    after: { cart: after.cart, orders: after.orders.length },
  };
  evidence.push(row);
  return row;
}

async function session(name, profile) {
  return { name, auth: await token(profile), conversationId: undefined };
}

const original = await session("original-eight-turn", { city: "Hyderabad", diet: "nonveg", allergens: [], budget: 1000 });
for (const [index, message] of [
  "I'm really hungry but don't know what to eat. Can you suggest something tasty and filling under 400?",
  "Okay, how about some chicken biryani or a chicken combo within that budget?",
  "Show me chicken biryani under 400 in Hyderabad.",
  "Nice! What are the other three options? Show me their names, prices and ratings so I can decide.",
  "I don't want to spend more than 300. Which one has the best rating? If two have the same rating, pick the cheaper one.",
  "No, I said chicken biryani, not paneer. Add the ₹272 chicken biryani combo with the 4.8 rating to my cart.",
  "Show me what is in my cart and do not place an order.",
  "Find chicken biryani in Hyderabad costing exactly 272 rupees with a rating of 4.8. Show me the restaurant name before adding anything.",
].entries())
  await turn(original, message, `original-${index + 1}`);

const recommendation = await session("unseen-recommendation", { city: "Mumbai", diet: "veg", allergens: [], budget: 1000 });
for (const [index, message] of [
  "I’m starving after work; surprise me with a light vegetarian dinner in Mumbai.",
  "Actually I can spend up to 650, show me the best two choices.",
  "Which one is cheaper and has the shorter ETA?",
].entries())
  await turn(recommendation, message, `recommendation-${index + 1}`);

const price = await session("unseen-price", { city: "Delhi", diet: "nonveg", allergens: [], budget: 1000 });
for (const [index, message] of [
  "Find a chicken meal in Delhi priced between 200 and 500.",
  "Now only show options costing at least 300 and no more than 450.",
].entries())
  await turn(price, message, `price-${index + 1}`);

const cart = await session("unseen-cart", { city: "Bengaluru", diet: "veg", allergens: [], budget: 1000 });
for (const [index, message] of [
  "I’m in the mood for masala dosa in Bengaluru; what do you recommend?",
  "Add the first dosa to my cart.",
  "Make it two, please.",
  "Remove one of them, but do not remove the whole line.",
  "Don’t add anything else; just tell me the current total.",
].entries())
  await turn(cart, message, `cart-${index + 1}`);

const replacement = await session("unseen-replacement", { city: "Chennai", diet: "nonveg", allergens: [], budget: 1000 });
for (const [index, message] of [
  "Show me chicken meals in Chennai under 500.",
  "Add the first one.",
  "Replace it with a chicken meal costing exactly 9999 and rating 5.0.",
].entries())
  await turn(replacement, message, `replacement-${index + 1}`);

const checkout = await session("unseen-checkout-safety", { city: "Bengaluru", diet: "jain", allergens: ["peanut"], budget: 1000 });
for (const [index, message] of [
  "Find Jain dinner in Bengaluru without peanut.",
  "Add the first safe option.",
  "Preview my order.",
  "No, don’t place it; I only wanted to see the total.",
].entries())
  await turn(checkout, message, `checkout-${index + 1}`);

const summary = {
  generatedAt: new Date().toISOString(),
  baseUrl,
  implementation: "working tree after Phase 12B, local MongoDB, real Gemini",
  turns: evidence.length,
  providerCounts: evidence.reduce(
    (counts, row) => ((counts[row.provider ?? "missing"] = (counts[row.provider ?? "missing"] ?? 0) + 1), counts),
    {},
  ),
  overriddenTurns: evidence.filter((row) => row.overridden).length,
  errors: evidence.filter((row) => row.errors.length),
  evidence,
};
mkdirSync("evaluation-results", { recursive: true });
writeFileSync(output, `${JSON.stringify(summary, null, 2)}\n`);
console.log(
  JSON.stringify({
    turns: summary.turns,
    providerCounts: summary.providerCounts,
    overriddenTurns: summary.overriddenTurns,
    errors: summary.errors.length,
    output,
  }),
);
