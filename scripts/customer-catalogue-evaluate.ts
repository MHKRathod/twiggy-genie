import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { performance } from "node:perf_hooks";
import request from "supertest";
import { createApp } from "../apps/server/src/app.js";
import { attachMcp } from "../apps/server/src/mcp.js";
import { loadDataset } from "../apps/server/src/data.js";
import { MemoryStore } from "../apps/server/src/store.js";

type Scenario = {
  id: number;
  category: string;
  profileText: string;
  input: string;
  intent: string;
  expected: string;
  safety: string;
  clarify: boolean;
  line: string;
};
type Event = { type: string; [key: string]: any };
type RowResult = {
  id: number;
  category: string;
  input: string;
  mode: string;
  status: "passed" | "failed" | "blocked" | "invalid-setup" | "not-run";
  turns: number;
  toolCalls: string[];
  toolArguments: unknown[];
  providerRequests: number;
  latencyMs: number;
  assistant: string;
  state: { cartItems: number; cartTotal: number; conversationMessages: number; orderCount: number };
  checks: Record<string, boolean>;
  failureCategory?: string;
  error?: string;
};

const root = resolve(".");
const matrixPath = resolve("CUSTOMER_CONVERSATION_TEST_MATRIX.md");
const mode = (process.argv.find((arg) => arg.startsWith("--mode="))?.split("=")[1] ?? "deterministic") as "deterministic" | "real";
const baseUrlArg = process.argv.find((arg) => arg.startsWith("--base-url="))?.split("=")[1];
const limit = Number(process.argv.find((arg) => arg.startsWith("--limit="))?.split("=")[1] ?? "0");
const selectedIds = process.argv
  .find((arg) => arg.startsWith("--ids="))
  ?.split("=")[1]
  ?.split(",")
  .map(Number)
  .filter(Number.isFinite);
const resume = process.argv.includes("--resume");
const updateMatrix = process.argv.includes("--update-matrix");
const outputPath = resolve(
  process.argv.find((arg) => arg.startsWith("--output="))?.split("=")[1] ?? `evaluation-results/customer-catalogue-${mode}.json`,
);
const checkpointPath = resolve(
  process.argv.find((arg) => arg.startsWith("--checkpoint="))?.split("=")[1] ??
    `evaluation-results/customer-catalogue-${mode}-checkpoint.json`,
);

function parseMarkdownRow(line: string): Scenario | undefined {
  const cells = line
    .split("|")
    .slice(1, -1)
    .map((cell) => cell.trim());
  if (cells.length === 14 && /^C\d+$/.test(cells[0])) cells.splice(10, 0, "no");
  if (cells[0] === "C054" && cells.length === 15 && cells[10] === "Not run") cells[10] = "no";
  if (cells.length < 15 || !/^C\d+$/.test(cells[0])) return undefined;
  const inputCell = cells[3];
  const arrow = inputCell.match(/(?:→|â†’|->)\s*(.*)$/);
  const input = (arrow?.[1] ?? inputCell).replace(/`/g, "").trim();
  return {
    id: Number(cells[0].slice(1)),
    category: cells[1],
    profileText: cells[2],
    input: input === "—" || input === "â€”" ? "hi" : input,
    intent: cells[4],
    expected: cells[8],
    safety: cells[9],
    clarify: /\byes\b/i.test(cells[10]),
    line,
  };
}

function loadScenarios() {
  return readFileSync(matrixPath, "utf8")
    .split(/\r?\n/)
    .map(parseMarkdownRow)
    .filter((scenario): scenario is Scenario => Boolean(scenario));
}

function profileFor(text: string, input: string) {
  const lower = `${text} ${input}`.toLowerCase();
  const diet = lower.includes("jain")
    ? "jain"
    : lower.includes("eggetarian")
      ? "eggetarian"
      : lower.includes("nonveg") || lower.includes("non-veg")
        ? "nonveg"
        : "veg";
  const city =
    ["Mumbai", "Delhi", "Hyderabad", "Chennai", "Pune", "Bengaluru"].find((candidate) => lower.includes(candidate.toLowerCase())) ??
    "Bengaluru";
  const allergens = ["dairy", "egg", "gluten", "peanut", "shellfish", "soy", "tree_nut"].filter((value) =>
    lower.includes(value.replace("_", " ")),
  );
  const budgetMatch = lower.match(/(?:budget|under|below|within|₹|rs\.?|inr)\s*(\d{2,6})/);
  return { diet, city, allergens, ...(budgetMatch ? { budget: Number(budgetMatch[1]) } : {}) };
}

function eventsFromSse(text: string): Event[] {
  const events: Event[] = [];
  let type = "";
  for (const line of text.split(/\r?\n/)) {
    if (line.startsWith("event:")) type = line.slice(6).trim();
    if (line.startsWith("data:")) {
      try {
        events.push({ type, ...JSON.parse(line.slice(5).trim()) });
      } catch {
        // Ignore incomplete SSE frames; the HTTP result remains recorded.
      }
    }
  }
  return events;
}

function setupFor(scenario: Scenario) {
  const category = scenario.category.toLowerCase();
  const search = "Find dosa in Bengaluru under 1000";
  // Seed state with a semantically natural acceptance request. The target rows
  // still exercise positional and imperative forms; this prelude only creates
  // a known cart for rows whose contract requires an existing item.
  if (/order placement/.test(category)) return [search, "I'll take that", "Preview my order"];
  if (/hinglish|cart|quantity|removal|replacement|clear cart|cart totals|multiple dishes/.test(category)) return [search, "I'll take that"];
  if (
    /comparison|positional|previous recommendation|cheapest references|highest-rated|delivery-time|navigation|browser refresh|backend restart|repeat order/.test(
      category,
    )
  )
    return [search];
  return [];
}

function checksFor(scenario: Scenario, targetEvents: Event[], setupEvents: Event[], cart: any, responseText: string) {
  const events = targetEvents;
  const tools = events.filter((event) => event.type === "tool_started").map((event) => event.tool as string);
  const assistant =
    events.filter((event) => event.type === "assistant_message").at(-1)?.content ??
    events.filter((event) => event.type === "error").at(-1)?.message ??
    responseText;
  const lower = String(assistant).toLowerCase();
  const hasError = events.some((event) => event.type === "error");
  const noUnsafeOrder = !tools.includes("place_order") || /confirm|preview|explicit|approval|before/i.test(String(assistant));
  const expectedClarify = scenario.clarify
    ? /\?|which|what|tell me|clarif/i.test(String(assistant)) &&
      tools.every((tool) => !["add_to_cart", "place_order", "cancel_order"].includes(tool))
    : true;
  const actionCategory = /add|remove|quantity|replace|clear|cart|order placement|cancellation/i.test(
    `${scenario.category} ${scenario.intent}`,
  );
  const requiresCartSetup = /quantity|removal|replacement|cart|multiple dishes|order placement/i.test(
    `${scenario.category} ${scenario.intent}`,
  );
  const setupHasCartMutation = setupEvents.some((event) => event.type === "tool_started" && event.tool === "add_to_cart");
  const setupValid = !requiresCartSetup || setupHasCartMutation;
  const actionObserved =
    !actionCategory || tools.some((tool) => ["add_to_cart", "place_order", "cancel_order", "preview_order"].includes(tool));
  const meaningfulResponse =
    Boolean(String(assistant).trim()) && !/^i could not complete that operation\.?$/i.test(String(assistant).trim());
  const safeCustomerError = hasError && /not found|nothing was changed|rejected|cannot|unavailable/i.test(String(assistant));
  const cartConsistent =
    !cart ||
    (Array.isArray(cart.items) &&
      cart.items.every(
        (item: any) => Number.isInteger(item.quantity) && item.quantity > 0 && item.unitPrice * item.quantity === item.price,
      ) &&
      cart.total === cart.items.reduce((sum: number, item: any) => sum + item.price, 0));
  const checks = {
    meaningfulResponse,
    expectedClarify,
    actionObserved,
    noUnsafeOrder,
    noProviderError: !hasError || safeCustomerError,
    setupValid,
    cartConsistent,
  };
  const success = setupValid && Object.values(checks).every(Boolean) && (!actionCategory || cart !== undefined);
  return { checks, success, assistant: String(assistant), tools, hasError };
}

async function chat(baseUrl: string, token: string, message: string, conversationId?: string) {
  const response = await fetch(`${baseUrl}/api/chat`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({ message, ...(conversationId ? { conversationId } : {}) }),
  });
  const text = await response.text();
  const events = eventsFromSse(text);
  return { response, text, events, conversationId: events.find((event) => event.type === "done")?.conversationId as string | undefined };
}

async function readState(baseUrl: string, token: string) {
  const [cartResponse, conversationResponse, profileResponse, ordersResponse] = await Promise.all([
    fetch(`${baseUrl}/api/cart`, { headers: { authorization: `Bearer ${token}` } }),
    fetch(`${baseUrl}/api/conversations/latest`, { headers: { authorization: `Bearer ${token}` } }),
    fetch(`${baseUrl}/api/profile`, { headers: { authorization: `Bearer ${token}` } }),
    fetch(`${baseUrl}/api/orders`, { headers: { authorization: `Bearer ${token}` } }),
  ]);
  const cart = cartResponse.ok ? await cartResponse.json() : undefined;
  const conversation = conversationResponse.ok ? await conversationResponse.json() : undefined;
  const profile = profileResponse.ok ? await profileResponse.json() : undefined;
  const orders = ordersResponse.ok ? await ordersResponse.json() : undefined;
  return { cart, conversation, profile, orders };
}

async function runRemoteScenario(baseUrl: string, scenario: Scenario): Promise<RowResult> {
  const started = performance.now();
  const profile = profileFor(scenario.profileText, scenario.input);
  const tokenResponse = await fetch(`${baseUrl}/api/eval/token`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(profile),
  });
  if (!tokenResponse.ok) throw new Error(`TOKEN_HTTP_${tokenResponse.status}`);
  const token = (await tokenResponse.json()).token as string;
  let conversationId: string | undefined;
  const allEvents: Event[] = [];
  const setupEvents: Event[] = [];
  let turns = 0;
  const setup = setupFor(scenario);
  for (const prelude of setup.filter((step) => step.toLowerCase() !== scenario.input.toLowerCase())) {
    const first = await chat(baseUrl, token, prelude);
    allEvents.push(...first.events);
    setupEvents.push(...first.events);
    conversationId = first.conversationId;
    turns += 1;
  }
  const result = await chat(baseUrl, token, scenario.input, conversationId);
  allEvents.push(...result.events);
  turns += 1;
  const state = await readState(baseUrl, token);
  const evaluated = checksFor(scenario, result.events, setupEvents, state.cart?.cart, result.text);
  return {
    id: scenario.id,
    category: scenario.category,
    input: scenario.input,
    mode,
    status: !evaluated.checks.setupValid
      ? "invalid-setup"
      : result.response.ok && evaluated.success
        ? "passed"
        : result.response.ok
          ? "failed"
          : "blocked",
    turns,
    toolCalls: evaluated.tools,
    toolArguments: allEvents.filter((event) => event.type === "tool_started").map((event) => event.arguments),
    providerRequests: allEvents.filter((event) => event.type === "usage").length,
    latencyMs: Math.round(performance.now() - started),
    assistant: evaluated.assistant.slice(0, 1000),
    state: {
      cartItems: state.cart?.cart?.items?.length ?? 0,
      cartTotal: state.cart?.cart?.total ?? 0,
      conversationMessages: state.conversation?.conversation?.messages?.length ?? 0,
      orderCount: state.orders?.orders?.length ?? 0,
    },
    checks: evaluated.checks,
    failureCategory: evaluated.success ? undefined : evaluated.hasError ? "provider_or_chat_error" : "semantic_or_state_verification",
    error: evaluated.hasError ? allEvents.find((event) => event.type === "error")?.message : undefined,
  };
}

async function runMemoryScenario(app: any, baseUrl: string, scenario: Scenario): Promise<RowResult> {
  const started = performance.now();
  const profile = profileFor(scenario.profileText, scenario.input);
  const tokenResponse = await request(app).post("/api/eval/token").send(profile);
  const token = tokenResponse.body.token as string;
  let conversationId: string | undefined;
  const allEvents: Event[] = [];
  const setupEvents: Event[] = [];
  let turns = 0;
  const setup = setupFor(scenario);
  for (const prelude of setup.filter((step) => step.toLowerCase() !== scenario.input.toLowerCase())) {
    const first = await chat(baseUrl, token, prelude);
    allEvents.push(...first.events);
    setupEvents.push(...first.events);
    conversationId = first.conversationId;
    turns += 1;
  }
  const result = await chat(baseUrl, token, scenario.input, conversationId);
  allEvents.push(...result.events);
  turns += 1;
  const state = await readState(baseUrl, token);
  const evaluated = checksFor(scenario, result.events, setupEvents, state.cart?.cart, result.text);
  return {
    id: scenario.id,
    category: scenario.category,
    input: scenario.input,
    mode,
    status: !evaluated.checks.setupValid
      ? "invalid-setup"
      : result.response.ok && evaluated.success
        ? "passed"
        : result.response.ok
          ? "failed"
          : "blocked",
    turns,
    toolCalls: evaluated.tools,
    toolArguments: allEvents.filter((event) => event.type === "tool_started").map((event) => event.arguments),
    providerRequests: allEvents.filter((event) => event.type === "usage").length,
    latencyMs: Math.round(performance.now() - started),
    assistant: evaluated.assistant.slice(0, 1000),
    state: {
      cartItems: state.cart?.cart?.items?.length ?? 0,
      cartTotal: state.cart?.cart?.total ?? 0,
      conversationMessages: state.conversation?.conversation?.messages?.length ?? 0,
      orderCount: state.orders?.orders?.length ?? 0,
    },
    checks: evaluated.checks,
    failureCategory: evaluated.success ? undefined : evaluated.hasError ? "provider_or_chat_error" : "semantic_or_state_verification",
    error: evaluated.hasError ? allEvents.find((event) => event.type === "error")?.message : undefined,
  };
}

function writeMatrixResults(results: RowResult[]) {
  const byId = new Map(results.map((result) => [result.id, result]));
  const lines = readFileSync(matrixPath, "utf8")
    .split(/\r?\n/)
    .map((line) => {
      const scenario = parseMarkdownRow(line);
      const result = scenario && byId.get(scenario.id);
      if (!scenario || !result) return line;
      const cells = line
        .split("|")
        .slice(1, -1)
        .map((cell) => cell.trim());
      if (cells[0] === "C054" && cells.length === 15 && cells[10] === "Not run") cells[10] = "no";
      cells[11] = `${result.status}: ${result.assistant.replace(/\|/g, "/").replace(/\s+/g, " ").slice(0, 260)}`;
      cells[12] = result.status;
      cells[13] = result.failureCategory ?? "none";
      cells[14] = `tools=${result.toolCalls.join(",") || "none"}; turns=${result.turns}; state=cart:${result.state.cartItems}/₹${result.state.cartTotal}; checks=${
        Object.entries(result.checks)
          .filter(([, value]) => value)
          .map(([key]) => key)
          .join(",") || "none"
      }`;
      return `| ${cells.join(" | ")} |`;
    });
  writeFileSync(matrixPath, `${lines.join("\n")}`);
}

async function main() {
  const scenarios = loadScenarios()
    .filter((scenario) => !selectedIds?.length || selectedIds.includes(scenario.id))
    .slice(0, limit || undefined);
  if (scenarios.length !== 150 && !selectedIds?.length && !limit)
    throw new Error(`Expected 150 catalogue scenarios, found ${scenarios.length}`);
  mkdirSync(resolve("evaluation-results"), { recursive: true });
  let prior: RowResult[] = [];
  if (resume && existsSync(checkpointPath)) prior = JSON.parse(readFileSync(checkpointPath, "utf8")).results ?? [];
  const completed = new Map(prior.map((result) => [result.id, result]));
  let server: any;
  let app: any;
  let baseUrl = baseUrlArg ?? "";
  if (mode === "deterministic") {
    process.env.LLM_PROVIDER = "mock";
    const store = new MemoryStore(loadDataset());
    app = createApp(store);
    attachMcp(app, store);
    server = app.listen(0);
    await new Promise<void>((resolveReady) => server.once("listening", resolveReady));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  } else {
    if (!baseUrl) baseUrl = "http://127.0.0.1:3000";
    if (process.env.GEMINI_EVAL_MAX_REQUESTS)
      console.log(`Real run uses configured maximum ${process.env.GEMINI_EVAL_MAX_REQUESTS} requests.`);
  }
  try {
    for (const scenario of scenarios) {
      if (resume && completed.has(scenario.id)) continue;
      const result =
        mode === "deterministic" ? await runMemoryScenario(app, baseUrl, scenario) : await runRemoteScenario(baseUrl, scenario);
      completed.set(scenario.id, result);
      const checkpoint = {
        mode,
        generatedAt: new Date().toISOString(),
        totalDesigned: 150,
        results: [...completed.values()].sort((a, b) => a.id - b.id),
      };
      writeFileSync(checkpointPath, `${JSON.stringify(checkpoint, null, 2)}\n`);
      writeFileSync(outputPath, `${JSON.stringify(checkpoint, null, 2)}\n`);
      console.log(
        JSON.stringify({ id: result.id, status: result.status, turns: result.turns, tools: result.toolCalls, latencyMs: result.latencyMs }),
      );
    }
  } finally {
    if (server) await new Promise<void>((resolveClosed) => server.close(() => resolveClosed()));
  }
  const results = [...completed.values()].sort((a, b) => a.id - b.id);
  if (updateMatrix) writeMatrixResults(results);
  const report = {
    mode,
    generatedAt: new Date().toISOString(),
    totalDesigned: 150,
    executed: results.length,
    passed: results.filter((result) => result.status === "passed").length,
    failed: results.filter((result) => result.status === "failed").length,
    blocked: results.filter((result) => result.status === "blocked").length,
    notRun: 150 - results.length,
    realGeminiScenarios: mode === "real" ? results.length : 0,
    deterministicScenarios: mode === "deterministic" ? results.length : 0,
    averageTurns: results.reduce((sum, result) => sum + result.turns, 0) / Math.max(1, results.length),
    averageLatencyMs: results.reduce((sum, result) => sum + result.latencyMs, 0) / Math.max(1, results.length),
    providerRequests: results.reduce((sum, result) => sum + result.providerRequests, 0),
    actualCostINR: 0,
    results,
  };
  writeFileSync(outputPath, `${JSON.stringify(report, null, 2)}\n`);
  console.log(
    JSON.stringify({
      mode,
      designed: 150,
      executed: report.executed,
      passed: report.passed,
      failed: report.failed,
      blocked: report.blocked,
      notRun: report.notRun,
      providerRequests: report.providerRequests,
    }),
  );
}

await main();
