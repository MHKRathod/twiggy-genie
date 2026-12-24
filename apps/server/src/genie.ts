import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type { ConversationMessage, ConversationState } from "./types.js";

type ToolName =
  | "search_restaurants"
  | "get_menu"
  | "add_to_cart"
  | "view_cart"
  | "preview_order"
  | "place_order"
  | "track_order"
  | "cancel_order";
type Plan =
  | { type: "search"; arguments: Record<string, unknown> }
  | { type: "add"; arguments: Record<string, unknown> }
  | { type: "view_cart" }
  | { type: "preview" }
  | { type: "place"; arguments: Record<string, unknown> }
  | { type: "track"; arguments: Record<string, unknown> }
  | { type: "cancel"; arguments: Record<string, unknown> }
  | { type: "clarify"; message: string }
  | { type: "respond"; message: string };

export type GenieEvent =
  | { type: "tool_started"; tool: string; arguments: Record<string, unknown> }
  | { type: "tool_result"; tool: string; result: unknown }
  | { type: "assistant_message"; content: string }
  | { type: "done"; conversationId: string }
  | { type: "error"; code: string; message: string };

type ProviderInput = { message: string; conversation: ConversationState };
type Provider = { plan(input: ProviderInput): Promise<Plan> };

const cities = ["Bengaluru", "Mumbai", "Delhi", "Hyderabad", "Chennai", "Pune"] as const;
const allergens = ["dairy", "egg", "gluten", "peanut", "shellfish", "soy", "tree_nut"] as const;

function quantityFrom(text: string) {
  const match = text.match(/(?:add|make it|quantity|two|three|four|five|six|seven|eight|nine|ten)\s*(\d+)?/i);
  if (match?.[1]) return Math.min(50, Math.max(1, Number(match[1])));
  const words: Record<string, number> = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
  for (const [word, value] of Object.entries(words)) if (text.toLowerCase().includes(word)) return value;
  return 1;
}

function budgetFrom(text: string) {
  const match = text.match(/(?:under|below|within|budget(?:\s+of)?|less than)\s*(?:₹|rs\.?|inr\s*)?(\d{2,6})/i);
  return match ? Number(match[1]) : undefined;
}

class RuleBasedProvider implements Provider {
  async plan({ message, conversation }: ProviderInput): Promise<Plan> {
    const text = message.trim();
    const lower = text.toLowerCase();
    const affirmative = /^(yes|yeah|yep|confirm|place it|do it|go ahead|okay|ok)\b/.test(lower);
    if (lower.includes("cancel") && conversation.lastOrderId) return { type: "cancel", arguments: { orderId: conversation.lastOrderId } };
    if ((lower.includes("track") || lower.includes("where is") || lower.includes("status")) && conversation.lastOrderId)
      return { type: "track", arguments: { orderId: conversation.lastOrderId } };
    if (affirmative && conversation.pendingConfirmationId) {
      if (conversation.pendingRequiresHighValueApproval && !conversation.approvalNonce)
        return {
          type: "place",
          arguments: { confirmationId: conversation.pendingConfirmationId, explicitConfirmation: true, stage: "approve" },
        };
      return {
        type: "place",
        arguments: {
          confirmationId: conversation.pendingConfirmationId,
          explicitConfirmation: true,
          stage: "commit",
          ...(conversation.approvalNonce ? { approvalNonce: conversation.approvalNonce } : {}),
        },
      };
    }
    if (lower.includes("preview") || lower.includes("show total") || lower.includes("checkout") || lower.includes("ready to order"))
      return { type: "preview" };
    if (lower.includes("cart") || lower.includes("what did i add")) return { type: "view_cart" };
    if ((lower.includes("add") || lower.includes("make it")) && conversation.lastSearch?.dishId)
      return {
        type: "add",
        arguments: {
          dishId: conversation.lastSearch.dishId,
          quantity: quantityFrom(lower),
          ...(conversation.lastSearch.maxPrice ? { budget: conversation.lastSearch.maxPrice } : {}),
        },
      };
    if (lower.includes("add") || lower.includes("order"))
      return { type: "clarify", message: "Which dish should I add? I can search by city, cuisine, diet, allergens, budget, or ETA." };
    const city = cities.find((candidate) => lower.includes(candidate.toLowerCase())) ?? conversation.lastSearch?.city ?? "Bengaluru";
    const diet = lower.includes("jain")
      ? "jain"
      : lower.includes("eggetarian")
        ? "eggetarian"
        : lower.includes("nonveg") || lower.includes("non-veg")
          ? "nonveg"
          : lower.includes("vegetarian") || lower.includes(" veg")
            ? "veg"
            : undefined;
    const maxPrice = budgetFrom(lower);
    const excluded = allergens.filter(
      (allergen) => lower.includes(`${allergen.replace("_", " ")}-free`) || lower.includes(`no ${allergen.replace("_", " ")}`),
    );
    const wantsSearch = /find|recommend|restaurant|food|dish|menu|hungry|eat|cuisine|meal/.test(lower);
    if (wantsSearch)
      return {
        type: "search",
        arguments: {
          city,
          ...(diet ? { diet } : {}),
          ...(maxPrice ? { maxPrice } : {}),
          ...(excluded.length ? { excludeAllergens: excluded } : {}),
        },
      };
    if (!text) return { type: "clarify", message: "What would you like to eat?" };
    return { type: "clarify", message: "Tell me a city and preference, for example: ‘Find Jain food in Bengaluru under 500, no peanut’." };
  }
}

class OpenAICompatibleProvider implements Provider {
  constructor(
    private readonly apiKey: string,
    private readonly model: string,
    private readonly baseUrl: string,
  ) {}
  async plan({ message, conversation }: ProviderInput): Promise<Plan> {
    const response = await fetch(`${this.baseUrl.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${this.apiKey}` },
      body: JSON.stringify({
        model: this.model,
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: "Return only a JSON plan matching the documented Genie action schema. Never claim tool success." },
          ...conversation.messages,
          { role: "user", content: message },
        ],
      }),
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new Error("LLM_PROVIDER_ERROR");
    const body = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const content = body.choices?.[0]?.message?.content;
    if (!content) throw new Error("LLM_MALFORMED_RESPONSE");
    const parsed = JSON.parse(content) as Plan;
    if (!parsed || typeof parsed !== "object" || !("type" in parsed)) throw new Error("LLM_MALFORMED_RESPONSE");
    return parsed;
  }
}

function createProvider(): Provider {
  const provider = process.env.LLM_PROVIDER ?? "mock";
  if (provider === "openai-compatible" && process.env.LLM_API_KEY && process.env.LLM_MODEL)
    return new OpenAICompatibleProvider(
      process.env.LLM_API_KEY,
      process.env.LLM_MODEL,
      process.env.LLM_BASE_URL ?? "https://api.openai.com/v1",
    );
  return new RuleBasedProvider();
}

function extractResult(value: unknown) {
  const response = value as { structuredContent?: { result?: unknown }; content?: Array<{ text?: string }>; isError?: boolean };
  if (response.isError) throw new Error("MCP_TOOL_ERROR");
  return response.structuredContent?.result ?? JSON.parse(response.content?.[0]?.text ?? "null");
}

export class GenieAgent {
  private readonly provider = createProvider();
  constructor(private readonly getConversation: (userId: string, conversationId?: string) => ConversationState | undefined) {}

  async handle(
    userId: string,
    conversationId: string | undefined,
    message: string,
    mcpUrl: string,
    token: string,
    emit: (event: GenieEvent) => void,
  ) {
    const conversation = this.getConversation(userId, conversationId);
    if (!conversation) throw new Error("CONVERSATION_NOT_FOUND");
    const userMessage: ConversationMessage = { role: "user", content: message, createdAt: new Date().toISOString() };
    conversation.messages.push(userMessage);
    let plan: Plan;
    try {
      plan = await this.provider.plan({ message, conversation });
    } catch {
      emit({ type: "error", code: "LLM_PROVIDER_ERROR", message: "The assistant provider is unavailable. Please retry." });
      return { conversationId: conversation.id };
    }
    let response = "";
    if (plan.type === "clarify" || plan.type === "respond") response = plan.message;
    else {
      const tool: ToolName =
        plan.type === "search"
          ? "search_restaurants"
          : plan.type === "add"
            ? "add_to_cart"
            : plan.type === "view_cart"
              ? "view_cart"
              : plan.type === "preview"
                ? "preview_order"
                : plan.type === "place"
                  ? "place_order"
                  : plan.type === "track"
                    ? "track_order"
                    : "cancel_order";
      const args = "arguments" in plan ? plan.arguments : {};
      emit({ type: "tool_started", tool, arguments: args });
      try {
        const result = await this.callMcp(mcpUrl, token, tool, args);
        emit({ type: "tool_result", tool, result });
        response = this.describe(tool, result, conversation);
      } catch (error) {
        const code = error instanceof Error && error.message === "MCP_TOOL_ERROR" ? "MCP_TOOL_ERROR" : "MCP_UNAVAILABLE";
        emit({ type: "error", code, message: "I could not complete that operation. No order was claimed as successful." });
        response = "I could not complete that operation. Please retry.";
      }
    }
    conversation.messages.push({ role: "assistant", content: response, createdAt: new Date().toISOString() });
    conversation.updatedAt = new Date().toISOString();
    emit({ type: "assistant_message", content: response });
    return { conversationId: conversation.id };
  }

  private async callMcp(url: string, token: string, name: ToolName, args: Record<string, unknown>) {
    const transport = new StreamableHTTPClientTransport(new URL(url), { requestInit: { headers: { authorization: `Bearer ${token}` } } });
    const client = new Client({ name: "twiggy-genie-agent", version: "0.4.0" });
    try {
      await client.connect(transport);
      return extractResult(await client.callTool({ name, arguments: args }));
    } finally {
      await client.close().catch(() => undefined);
    }
  }

  private describe(tool: ToolName, value: any, conversation: ConversationState) {
    if (tool === "search_restaurants") {
      const results = value.results ?? [];
      const first = results[0]?.matchingDishes?.[0];
      conversation.lastSearch = {
        city: results[0]?.restaurant?.city ?? conversation.lastSearch?.city ?? "Bengaluru",
        dishId: first?.id,
        restaurantId: results[0]?.restaurant?.id,
      };
      if (!results.length) return "I could not find a safe matching restaurant. Try a broader budget, city, or preference.";
      return `I found ${results.length} safe restaurant option${results.length === 1 ? "" : "s"}. The top dish is ${first?.name ?? "available on the menu"}. Say ‘add the first one’ to add it to your cart.`;
    }
    if (tool === "add_to_cart")
      return `Added the item to your cart. Your authoritative cart total is ₹${value.cart?.total ?? "unavailable"}. Say ‘preview my order’ when ready.`;
    if (tool === "view_cart") return `Your cart total is ₹${value.cart?.total ?? 0}.`;
    if (tool === "preview_order") {
      conversation.pendingConfirmationId = value.confirmationId;
      conversation.pendingRequiresHighValueApproval = Boolean(value.requiresHighValueConfirmation);
      conversation.approvalNonce = undefined;
      return conversation.pendingRequiresHighValueApproval
        ? `Your preview total is ₹${value.total}. This is above ₹2,000. Please explicitly confirm the additional high-value approval step.`
        : `Your order preview total is ₹${value.total}. Please explicitly confirm if you want me to place it.`;
    }
    if (tool === "place_order" && value.approvalStage) {
      conversation.approvalNonce = value.approvalNonce;
      return "The high-value approval stage is ready. Please explicitly confirm once more to place the order.";
    }
    if (tool === "place_order") {
      conversation.lastOrderId = value.order?.id;
      conversation.pendingConfirmationId = undefined;
      conversation.approvalNonce = undefined;
      conversation.pendingRequiresHighValueApproval = undefined;
      return `Order placed successfully. Your order ID is ${value.order?.id ?? "unavailable"}, with an estimated ETA of ${value.order?.etaMinutes ?? "unavailable"} minutes.`;
    }
    if (tool === "track_order") return `Your order status is ${value.order?.status ?? "unavailable"}.`;
    if (tool === "cancel_order") return value.cancelled ? "Your order was cancelled successfully." : "The order was not cancelled.";
    return "Done.";
  }
}
