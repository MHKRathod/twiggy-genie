import request from "supertest";
import { afterEach, describe, expect, it } from "vitest";
import { createApp } from "../apps/server/src/app.js";
import { attachMcp } from "../apps/server/src/mcp.js";
import { MemoryStore } from "../apps/server/src/store.js";
import { displayedResults } from "../apps/server/src/conversation-results.js";
import type { GenieProvider } from "../apps/server/src/genie.js";
import type { Dish, Restaurant } from "../apps/server/src/types.js";

const servers: Array<ReturnType<ReturnType<typeof createApp>["listen"]>> = [];
afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => new Promise<void>((resolve) => server.close(() => resolve()))));
});

function restaurant(id: string, name: string, cuisine: string): Restaurant {
  return {
    id,
    name,
    cuisine,
    city: "Hyderabad",
    description: "",
    lat: 17.38,
    lng: 78.48,
    rating: 4.8,
    open_hours: "00:00-23:59",
    is_open: true,
    price_band: 2,
  };
}
function dish(id: string, restaurantId: string, name: string, price: number, rating: number, spice = 4): Dish {
  return {
    id,
    restaurant_id: restaurantId,
    name,
    price,
    rating,
    veg_type: "nonveg",
    allergens: [],
    jain_friendly: false,
    spice_level: spice,
    prep_minutes: 15,
  };
}
const restaurants = [
  restaurant("R028", "Urban Express 28", "Biryani"),
  restaurant("R034", "Chaat Darbar 34", "South Indian"),
  restaurant("R076", "Tiffin Express 76", "Biryani"),
  restaurant("R004", "Royal Corner 4", "Biryani"),
  restaurant("R101", "Healthy Cafe", "Healthy"),
];
// Synthetic fixture: the two Chettinad IDs are intentionally test-only.
// Prices/ratings mirror the reported customer's visible examples.
const dishes = [
  dish("D0695", "R028", "Hyderabadi Chicken Biryani (Combo)", 272, 4.8),
  dish("D0001", "R034", "Chettinad Chicken (Large)", 231, 4.8),
  dish("D0004", "R034", "Chettinad Chicken (Large)", 184, 4.6),
  dish("D1898", "R076", "Hyderabadi Chicken Biryani (Combo)", 286, 4.8),
  dish("D0091", "R004", "Hyderabadi Chicken Biryani (Combo)", 228, 4.6),
  dish("D0006", "R101", "Grilled Chicken Bowl", 320, 4.7, 2),
];
type Intent = Awaited<ReturnType<GenieProvider["plan"]>>["intent"];

async function fixture() {
  const store = new MemoryStore({
    restaurants,
    dishes,
    restaurantsById: new Map(restaurants.map((item) => [item.id, item])),
    dishesById: new Map(dishes.map((item) => [item.id, item])),
  });
  let next: Intent = { action: "clarify" };
  const provider: GenieProvider = {
    async plan() {
      return { intent: structuredClone(next) };
    },
  };
  const app = createApp(store, provider);
  attachMcp(app, store);
  const server = app.listen(0);
  servers.push(server);
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const token: string = (
    await request(app).post("/api/eval/token").send({ city: "Hyderabad", diet: "nonveg", allergens: [], budget: 1000 })
  ).body.token;
  let conversationId: string | undefined;
  async function turn(message: string, intent: Intent) {
    next = intent;
    const response = await request(app)
      .post("/api/chat")
      .set("authorization", `Bearer ${token}`)
      .send({ message, conversationId })
      .expect(200);
    const assistant = JSON.parse(response.text.match(/event: assistant_message\ndata: (.+)/)?.[1] ?? "{}").content as string | undefined;
    const done = JSON.parse(response.text.match(/event: done\ndata: (.+)/)?.[1] ?? "{}");
    conversationId = done.conversationId;
    expect(conversationId).toBeTruthy();
    expect(assistant).toBeTruthy();
    const tools = [...response.text.matchAll(/event: tool_started\ndata: (.+)/g)].map((match) => JSON.parse(match[1]));
    const conversation = (await request(app).get("/api/conversations/latest").set("authorization", `Bearer ${token}`)).body.conversation;
    const cart = (await request(app).get("/api/cart").set("authorization", `Bearer ${token}`)).body.cart;
    return { assistant: assistant!, tools, conversation, cart, shown: displayedResults(conversation) };
  }
  return { turn, app, token };
}

describe("Phase 13 result grounding through the actual HTTP/MCP path (controlled provider)", () => {
  it("handles misclassified natural-language requests, exact displayed ordinals, budget and replacement", async () => {
    const { turn, app, token } = await fixture();
    const stale = await turn("chicken biryani", { action: "search", query: "chicken biryani" });
    expect(stale.shown.every((item) => item.name.includes("Biryani"))).toBe(true);
    const hungry = await turn("I'm starving. What would you recommend for lunch today?", { action: "search", query: "chicken biryani" });
    expect(hungry.tools[0].arguments.query).toBeUndefined();
    expect(hungry.shown.some((item) => item.name.includes("Grilled Chicken Bowl"))).toBe(true);

    const spicy = await turn("Something spicy, preferably chicken, but not too expensive.", { action: "search", query: "spicy chicken" });
    expect(spicy.shown.map((item) => item.dishId)).toEqual(["D0001", "D0695", "D1898", "D0004"]);
    expect(spicy.assistant).toContain("My first option is Chettinad Chicken (Large) at Chaat Darbar 34, ₹231");
    expect(spicy.assistant).not.toContain("Grilled Chicken Bowl");

    const details = await turn(
      "What is the name, restaurant, price and rating of the first option you just showed me? Don't add anything yet.",
      { action: "clarify" },
    );
    expect(details.assistant).toContain("Chaat Darbar 34, ₹231, rating 4.8");
    expect(details.tools).toEqual([]);
    expect(details.cart.items).toEqual([]);

    const budget = await turn("I have only 350 rupees. What are my best options?", { action: "search", query: "spicy chicken" });
    expect(budget.conversation.activeConstraints.maxPrice).toBe(350);
    expect(budget.shown.every((item) => item.price <= 350)).toBe(true);

    const recommendation = await turn("Which of these would you personally recommend and why?", {
      action: "search",
      query: "spicy chicken",
    });
    expect(recommendation.assistant).toContain("I recommend it for its catalogue rating");
    expect(recommendation.assistant).toContain("₹231");

    const cheapest = await turn("Show me the three cheapest options. Sort them from lowest to highest price.", {
      action: "search",
      query: "spicy chicken",
    });
    expect(cheapest.shown.map((item) => item.price)).toEqual([184, 228, 231]);
    expect(cheapest.assistant.match(/^\d+\./gm)).toHaveLength(3);

    const invalid = await turn("Add the fourth option you just showed me to my cart.", {
      action: "add",
      reference: { type: "dish_id", value: "D0695" },
    });
    expect(invalid.tools).toEqual([]);
    expect(invalid.cart.items).toEqual([]);

    const list = await turn("Show me the best four options.", { action: "compare", ranking: "highest_rated", resultCount: 4 });
    expect(list.shown[3].dishId).toBe("D0004");
    const added = await turn("Add the fourth option you just showed me to my cart.", {
      action: "add",
      reference: { type: "dish_id", value: "D0695" },
      quantity: 1,
    });
    expect(added.tools[0]).toMatchObject({ tool: "add_to_cart", arguments: { dishId: "D0004", quantity: 1 } });
    expect(added.cart.items).toEqual([expect.objectContaining({ dishId: "D0004", quantity: 1, unitPrice: 184 })]);

    // Reproduce a genuinely incorrect existing cart line before testing repair.
    await request(app).delete("/api/cart/items/D0004").set("authorization", `Bearer ${token}`);
    await request(app)
      .post("/api/cart/items")
      .set("authorization", `Bearer ${token}`)
      .send({ dishId: "D0695", quantity: 1, replaceCart: true })
      .expect(201);
    const replaced = await turn(
      "You added the wrong dish. I asked for Chettinad Chicken costing ₹184 from Chaat Darbar 34. Remove the biryani and replace it with that exact dish.",
      { action: "add", reference: { type: "dish_id", value: "D0695" } },
    );
    expect(replaced.tools[0]).toMatchObject({
      tool: "add_to_cart",
      arguments: { operation: "replace", dishId: "D0695", newDishId: "D0004" },
    });
    expect(replaced.cart.items).toEqual([expect.objectContaining({ dishId: "D0004", quantity: 1, unitPrice: 184 })]);

    const refused = await turn("Replace it with Chettinad Chicken costing ₹9999 from Chaat Darbar 34.", {
      action: "replace",
      replacementReference: { type: "dish_id", value: "D0001" },
    });
    expect(refused.tools).toEqual([]);
    expect(refused.cart.version).toBe(replaced.cart.version);
    expect(refused.cart.items).toEqual(replaced.cart.items);

    const hypothetical = await turn("What would happen if I add the first option?", {
      action: "add",
      reference: { type: "position", value: 1 },
    });
    expect(hypothetical.tools).toEqual([]);
    expect(hypothetical.cart.version).toBe(replaced.cart.version);
    const quantity = await turn("Make it two.", { action: "update_quantity", reference: { type: "cart_item", value: "1" }, quantity: 2 });
    expect(quantity.tools).toEqual([]);
    expect(quantity.assistant).toContain("₹368");
    expect(quantity.cart.version).toBe(replaced.cart.version);
  });
});
