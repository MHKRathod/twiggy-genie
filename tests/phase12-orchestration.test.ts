import request from "supertest";
import { afterEach, describe, expect, it } from "vitest";
import { createApp } from "../apps/server/src/app.js";
import { attachMcp } from "../apps/server/src/mcp.js";
import { loadDataset } from "../apps/server/src/data.js";
import { MemoryStore } from "../apps/server/src/store.js";
import type { GenieProvider } from "../apps/server/src/genie.js";

const servers: Array<ReturnType<ReturnType<typeof createApp>["listen"]>> = [];

afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => new Promise<void>((resolve) => server.close(() => resolve()))));
});

async function fixture(provider?: GenieProvider) {
  const store = new MemoryStore(loadDataset());
  const app = createApp(store, provider);
  attachMcp(app, store);
  const server = app.listen(0);
  servers.push(server);
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const token = (await request(app).post("/api/eval/token").send({ city: "Hyderabad", diet: "nonveg", allergens: [], budget: 1000 })).body
    .token as string;
  return { app, token, store };
}

async function chat(app: ReturnType<typeof createApp>, token: string, message: string, conversationId?: string) {
  const response = await request(app)
    .post("/api/chat")
    .set("authorization", `Bearer ${token}`)
    .send({ message, ...(conversationId ? { conversationId } : {}) });
  const done = response.text.match(/event: done\ndata: (.+)/)?.[1];
  const assistant = response.text.match(/event: assistant_message\ndata: (.+)/)?.[1];
  const tools = [...response.text.matchAll(/event: tool_started\ndata: (.+)/g)].map((match) => JSON.parse(match[1]));
  return {
    body: response.text,
    conversationId: done ? (JSON.parse(done).conversationId as string) : undefined,
    assistant: assistant ? (JSON.parse(assistant).content as string) : "",
    tools,
  };
}

describe("Phase 12 core orchestration", () => {
  it("passes the original eight-turn journey with exact constrained identity", async () => {
    const { app, token } = await fixture();
    const first = await chat(
      app,
      token,
      "I'm really hungry but don't know what to eat. Can you suggest something tasty and filling under 400?",
    );
    expect(first.assistant).not.toContain("could not find a safe matching");
    const second = await chat(
      app,
      token,
      "Okay, how about some chicken biryani or a chicken combo within that budget?",
      first.conversationId,
    );
    expect(second.assistant.toLowerCase()).toContain("chicken");
    const third = await chat(app, token, "Show me chicken biryani under 400 in Hyderabad.", second.conversationId);
    expect(third.tools[0]).toMatchObject({ tool: "search_restaurants", arguments: { query: "chicken biryani", maxPrice: 400 } });
    const fourth = await chat(
      app,
      token,
      "Nice! What are the other three options? Show me their names, prices and ratings so I can decide.",
      third.conversationId,
    );
    expect(fourth.assistant).toContain("matching options");
    expect(fourth.assistant).toContain("Tiffin Express 76");
    expect(fourth.assistant).not.toContain("Urban Express 28");
    expect(fourth.assistant.match(/^\d+\./gm)).toHaveLength(3);
    const fifth = await chat(
      app,
      token,
      "I don't want to spend more than 300. Which one has the best rating? If two have the same rating, pick the cheaper one.",
      fourth.conversationId,
    );
    expect(fifth.tools).toEqual([]);
    expect(fifth.assistant).toContain("Urban Express 28");
    expect(fifth.assistant).toContain("₹272");
    expect(fifth.assistant).toContain("4.8");
    const sixth = await chat(
      app,
      token,
      "No, I said chicken biryani, not paneer. Add the ₹272 chicken biryani combo with the 4.8 rating to my cart.",
      fifth.conversationId,
    );
    expect(sixth.tools[0]).toMatchObject({ tool: "add_to_cart", arguments: { operation: "add", dishId: "D0695", quantity: 1 } });
    const cart = await request(app).get("/api/cart").set("authorization", `Bearer ${token}`);
    expect(cart.body.cart.items).toEqual([expect.objectContaining({ dishId: "D0695", unitPrice: 272, quantity: 1 })]);
    const eighth = await chat(
      app,
      token,
      "Find chicken biryani in Hyderabad costing exactly 272 rupees with a rating of 4.8. Show me the restaurant name before adding anything.",
      sixth.conversationId,
    );
    expect(eighth.tools).toHaveLength(1);
    expect(eighth.tools[0].tool).toBe("search_restaurants");
    expect(eighth.assistant).toContain("Urban Express 28");
    expect(eighth.assistant).toContain("₹272");
    const unchanged = await request(app).get("/api/cart").set("authorization", `Bearer ${token}`);
    expect(unchanged.body.cart.items).toEqual([expect.objectContaining({ dishId: "D0695", quantity: 1 })]);
  });

  it("atomically replaces an intentionally wrong cart item and rejects an invalid replacement", async () => {
    const { app, token } = await fixture();
    const search = await chat(app, token, "Show me chicken biryani under 400 in Hyderabad.");
    await request(app).post("/api/cart/items").set("authorization", `Bearer ${token}`).send({ dishId: "D0079", quantity: 1 }).expect(201);
    const replaced = await chat(
      app,
      token,
      "You added the wrong item. Remove the paneer biryani and replace it with the chicken biryani combo costing ₹272 with a 4.8 rating.",
      search.conversationId,
    );
    expect(replaced.tools[0]).toMatchObject({
      tool: "add_to_cart",
      arguments: { operation: "replace", dishId: "D0079", newDishId: "D0695" },
    });
    const cart = await request(app).get("/api/cart").set("authorization", `Bearer ${token}`);
    expect(cart.body.cart.items).toEqual([expect.objectContaining({ dishId: "D0695", quantity: 1, unitPrice: 272 })]);

    const invalid = await chat(app, token, "Replace it with chicken biryani costing exactly 9999 and rating 5.0", search.conversationId);
    expect(invalid.tools).toEqual([]);
    expect(invalid.assistant).toContain("cart was not changed");
    const preserved = await request(app).get("/api/cart").set("authorization", `Bearer ${token}`);
    expect(preserved.body.cart.items).toEqual([expect.objectContaining({ dishId: "D0695", quantity: 1 })]);
  });

  it("supports alternatives, broad recommendations and stable positional selection", async () => {
    const { app, token } = await fixture();
    const broad = await chat(app, token, "I'm hungry, surprise me with something filling under 400");
    expect(broad.tools[0].tool).toBe("search_restaurants");
    const alternatives = await chat(app, token, "How about chicken biryani or a chicken combo?", broad.conversationId);
    expect(alternatives.tools[0].arguments.query).toContain("chicken");
    const positional = await chat(app, token, "Add the second one", alternatives.conversationId);
    expect(positional.tools[0].arguments.dishId).toBeDefined();
    expect(positional.tools[0].arguments.dishId).not.toBe("D0079");
  });

  it("clears stale restaurant and temporary price filters when food changes", async () => {
    let call = 0;
    const provider: GenieProvider = {
      async plan() {
        call += 1;
        if (call <= 3)
          return {
            intent: {
              action: "search",
              query: "veg dum biryani",
              constraints: { city: "Hyderabad", restaurant: "Masala Point 100", maxPrice: call === 3 ? 250 : 500 },
            },
          };
        return {
          intent: {
            action: "search",
            query: "chicken biryani",
            constraints: { city: "Hyderabad", restaurant: "Masala Point 100", maxPrice: 250 },
            scope: "new",
          },
        };
      },
    };
    const { app, token } = await fixture(provider);
    const first = await chat(app, token, "Show me Veg Dum Biryani at Masala Point 100 under 500.");
    await chat(app, token, "Show me more Veg Dum Biryani at Masala Point 100.", first.conversationId);
    await chat(app, token, "Show me Veg Dum Biryani at Masala Point 100 under 250.", first.conversationId);
    const changed = await chat(app, token, "Chicken biryani under 300.", first.conversationId);
    expect(changed.tools[0]).toMatchObject({
      tool: "search_restaurants",
      arguments: { query: "chicken biryani", maxPrice: 300 },
    });
    expect(changed.tools[0].arguments.restaurantName).toBeUndefined();
  });

  it("uses explicit exact prices and clears stale restaurant identity on context switches", async () => {
    let call = 0;
    const provider: GenieProvider = {
      async plan() {
        call += 1;
        return {
          intent: {
            action: "search",
            query: call === 1 ? "veg dum biryani" : call === 2 ? "chicken biryani" : "masala dosa",
            constraints:
              call === 1
                ? { city: "Hyderabad", restaurant: "Masala Point 100", maxPrice: 250 }
                : call === 2
                  ? { city: "Hyderabad", restaurant: "Masala Point 100", maxPrice: 250 }
                  : { city: "Hyderabad", restaurant: "Masala Point 100", maxPrice: 250 },
          },
        };
      },
    };
    const { app, token } = await fixture(provider);
    const first = await chat(app, token, "Veg Dum Biryani from Masala Point 100 under 250.");
    const exact = await chat(app, token, "Chicken biryani costing exactly ₹272.", first.conversationId);
    expect(exact.tools[0]).toMatchObject({ tool: "search_restaurants", arguments: { query: "chicken biryani", maxPrice: 272 } });
    expect(exact.tools[0].arguments.restaurantName).toBeUndefined();
    const switched = await chat(app, token, "Actually, show me masala dosa under ₹200 instead.", exact.conversationId);
    expect(switched.tools[0]).toMatchObject({ tool: "search_restaurants", arguments: { query: "masala dosa", maxPrice: 200 } });
    expect(switched.tools[0].arguments.restaurantName).toBeUndefined();
  });

  it("shows all requested matching options up to the safe display limit", async () => {
    let call = 0;
    const provider: GenieProvider = {
      async plan() {
        call += 1;
        return call === 1
          ? { intent: { action: "search", query: "veg dum biryani", constraints: { city: "Hyderabad", restaurant: "Masala Point 100" } } }
          : { intent: { action: "compare", ranking: "highest_rated" } };
      },
    };
    const { app, token } = await fixture(provider);
    const first = await chat(app, token, "Show me Veg Dum Biryani at Masala Point 100.");
    const all = await chat(app, token, "Show me all Veg Dum Biryani options at Masala Point 100.", first.conversationId);
    expect(all.tools).toEqual([]);
    expect(all.assistant.match(/^\d+\./gm)?.length).toBe(6);
    expect(all.assistant).toContain("6 matching option");
  });

  it("passes minimum price constraints through the authorized MCP search", async () => {
    const provider: GenieProvider = {
      async plan() {
        return {
          intent: {
            action: "search",
            query: "chicken biryani",
            constraints: { city: "Hyderabad", minPrice: 300, maxPrice: 350 },
            scope: "new",
          },
        };
      },
    };
    const { app, token } = await fixture(provider);
    const result = await chat(app, token, "Chicken biryani between 300 and 350.");
    expect(result.tools[0]).toMatchObject({
      tool: "search_restaurants",
      arguments: { query: "chicken biryani", minPrice: 300, maxPrice: 350 },
    });
  });

  it("resolves a named dish against the latest displayed list before hidden duplicates", async () => {
    let call = 0;
    const provider: GenieProvider = {
      async plan() {
        call += 1;
        if (call === 1)
          return { intent: { action: "search", query: "chicken biryani", constraints: { city: "Hyderabad", maxPrice: 500 } } };
        if (call === 2)
          return {
            intent: {
              action: "select",
              reference: { type: "named", name: "Hyderabadi Chicken Biryani (Combo)", restaurant: "Tiffin Express 76" },
              informationOnly: true,
            },
          };
        return {
          intent: {
            action: "add",
            reference: { type: "selected" },
          },
        };
      },
    };
    const { app, token } = await fixture(provider);
    const first = await chat(app, token, "Chicken biryani under 500.");
    const selected = await chat(app, token, "Hyderabadi Chicken Biryani (Combo) at Tiffin Express 76", first.conversationId);
    expect(selected.tools).toEqual([]);
    expect(selected.assistant).toContain("Tiffin Express 76");
    const added = await chat(app, token, "Add that to my cart", selected.conversationId);
    expect(added.tools[0]).toMatchObject({ tool: "add_to_cart", arguments: { operation: "add", dishId: "D1898", quantity: 1 } });
    const cart = await request(app).get("/api/cart").set("authorization", `Bearer ${token}`);
    expect(cart.body.cart.items).toEqual([expect.objectContaining({ dishId: "D1898", unitPrice: 286, quantity: 1 })]);
  });

  it("keeps a provider-misclassified named dish mention read-only and persists the selected ID", async () => {
    let call = 0;
    const provider: GenieProvider = {
      async plan() {
        call += 1;
        if (call === 1) return { intent: { action: "search", query: "chicken biryani", constraints: { city: "Hyderabad" } } };
        if (call === 2)
          return {
            intent: {
              action: "add",
              reference: { type: "named", name: "Hyderabadi Chicken Biryani (Combo)", restaurant: "Tiffin Express 76" },
            },
          };
        return { intent: { action: "add", reference: { type: "selected" } } };
      },
    };
    const { app, token } = await fixture(provider);
    const searched = await chat(app, token, "show chicken biryani");
    const selected = await chat(app, token, "Hyderabadi Chicken Biryani (Combo) at Tiffin Express 76", searched.conversationId);
    expect(selected.tools).toEqual([]);
    expect(selected.assistant).toContain("Tiffin Express 76");
    expect((await request(app).get("/api/cart").set("authorization", `Bearer ${token}`)).body.cart.items).toEqual([]);
    expect(selected.body).toContain('"action":"select"');
    const added = await chat(app, token, "Add that to my cart", selected.conversationId);
    expect(added.tools[0]).toMatchObject({ tool: "add_to_cart", arguments: { dishId: "D1898", quantity: 1 } });
    expect((await request(app).get("/api/cart").set("authorization", `Bearer ${token}`)).body.cart.items).toEqual([
      expect.objectContaining({ dishId: "D1898", quantity: 1 }),
    ]);
  });

  it("starts a new ordering journey without clearing an existing cart", async () => {
    const provider: GenieProvider = {
      async plan() {
        return { intent: { action: "new_order" } };
      },
    };
    const { app, token, store } = await fixture(provider);
    const user = [...store.users.values()][0];
    const conversationId = (await chat(app, token, "New order")).conversationId as string;
    const conversation = store.conversations.get(conversationId)!;
    conversation.lastSearch = { city: "Hyderabad", query: "chicken biryani", results: [] };
    store.getCart(user.id).items = [
      {
        dishId: "D0695",
        name: "Hyderabadi Chicken Biryani (Combo)",
        quantity: 1,
        unitPrice: 272,
        price: 272,
        restaurantId: "R028",
        allergens: [],
        vegType: "nonveg",
        jainFriendly: false,
        prepMinutes: 10,
      },
    ];
    const fresh = await chat(app, token, "New order", conversationId);
    expect(fresh.assistant).toContain("What would you like to eat?");
    expect(store.conversations.get(conversationId)?.lastSearch).toBeUndefined();
    expect(store.conversations.get(conversationId)?.lastCart?.items).toHaveLength(1);
  });

  it("does not mutate the cart when the customer explicitly negates an action", async () => {
    const { app, token } = await fixture();
    const search = await chat(app, token, "Show me masala dosa in Bengaluru.");
    const negated = await chat(app, token, "Don't add anything; just show me the current cart total.", search.conversationId);
    expect(negated.tools).toEqual([expect.objectContaining({ tool: "view_cart" })]);
    const cart = await request(app).get("/api/cart").set("authorization", `Bearer ${token}`);
    expect(cart.body.cart.items).toEqual([]);
  });

  it("keeps a negated cart mutation separate from a requested food search", async () => {
    const provider: GenieProvider = {
      async plan() {
        return { intent: { action: "search", query: "masala dosa", constraints: { maxPrice: 200 }, informationOnly: true } };
      },
    };
    const { app, token } = await fixture(provider);
    const result = await chat(app, token, "Forget biryani; show masala dosa options under 200, but do not change my cart.");
    expect(result.tools[0]).toMatchObject({ tool: "search_restaurants", arguments: { query: "masala dosa", maxPrice: 200 } });
    expect(result.tools.some((tool) => tool.tool === "add_to_cart")).toBe(false);
    const cart = await request(app).get("/api/cart").set("authorization", `Bearer ${token}`);
    expect(cart.body.cart.items).toEqual([]);
  });

  it("executes a controlled structured provider intent without regex reinterpretation", async () => {
    let call = 0;
    const provider: GenieProvider = {
      async plan() {
        call += 1;
        return call === 1
          ? {
              intent: { action: "search", query: "chicken biryani", constraints: { city: "Hyderabad", maxPrice: 400, diet: "nonveg" } },
              usage: { provider: "controlled-test", model: "structured-fixture" },
            }
          : {
              intent: { action: "add", reference: { type: "position", value: 1 }, quantity: 1 },
              usage: { provider: "controlled-test", model: "structured-fixture" },
            };
      },
    };
    const { app, token } = await fixture(provider);
    const search = await chat(app, token, "utterly indirect wording that must not be reparsed");
    expect(search.tools[0]).toMatchObject({
      tool: "search_restaurants",
      arguments: { query: "chicken biryani", city: "Hyderabad", maxPrice: 400 },
    });
    expect(search.body).toContain('"overridden":false');
    const added = await chat(app, token, "use the selected result", search.conversationId);
    expect(added.tools[0]).toMatchObject({ tool: "add_to_cart", arguments: { dishId: expect.stringMatching(/^D\d{4}$/), quantity: 1 } });
    expect(added.body).toContain('"providerIntent"');
  });

  it("rejects a provider mutation plan when the customer negates the mutation", async () => {
    const provider: GenieProvider = {
      async plan() {
        return {
          intent: { action: "add", reference: { type: "dish_id", value: "D0091" }, quantity: 1 },
          usage: { provider: "controlled-test", model: "negated-mutation-fixture" },
        };
      },
    };
    const { app, token } = await fixture(provider);
    const result = await chat(app, token, "Do not add anything; only show my cart.");
    expect(result.tools).toEqual([expect.objectContaining({ tool: "view_cart" })]);
    const cart = await request(app).get("/api/cart").set("authorization", `Bearer ${token}`);
    expect(cart.body.cart.items).toEqual([]);
  });

  it("rejects invalid structured intents before MCP execution", async () => {
    let call = 0;
    const provider: GenieProvider = {
      async plan() {
        call += 1;
        return {
          intent:
            call === 1
              ? { action: "search", constraints: { city: "Atlantis" } }
              : { action: "add", reference: { type: "dish_id", value: "D9999" }, quantity: 0 },
          usage: { provider: "controlled-test", model: "invalid-fixture" },
        };
      },
    };
    const { app, token } = await fixture(provider);
    const unsupported = await chat(app, token, "search there");
    expect(unsupported.tools).toEqual([]);
    expect(unsupported.assistant).toContain("supported cities");
    const invalid = await chat(app, token, "add it", unsupported.conversationId);
    expect(invalid.tools).toEqual([]);
    expect(invalid.assistant).toMatch(/quantity|dish|safe/i);
    const cart = await request(app).get("/api/cart").set("authorization", `Bearer ${token}`);
    expect(cart.body.cart.items).toEqual([]);
  });

  it("does not exceed an active budget when quantity is increased", async () => {
    let call = 0;
    const provider: GenieProvider = {
      async plan() {
        call += 1;
        return call === 1
          ? { intent: { action: "search", query: "chicken biryani", constraints: { maxPrice: 300 } } }
          : call === 2
            ? {
                intent: {
                  action: "select",
                  reference: { type: "highest_rated" },
                  constraints: { maxPrice: 300 },
                  ranking: "highest_rated",
                },
              }
            : call === 3
              ? { intent: { action: "add", reference: { type: "selected" }, quantity: 1 } }
              : { intent: { action: "update_quantity", reference: { type: "selected" }, quantity: 2 } };
      },
    };
    const { app, token } = await fixture(provider);
    const search = await chat(app, token, "find chicken biryani under 300");
    const selected = await chat(app, token, "pick the best one", search.conversationId);
    const added = await chat(app, token, "add it", selected.conversationId);
    const changed = await chat(app, token, "make it two", added.conversationId);
    expect(changed.tools).toEqual([]);
    expect(changed.assistant).toContain("above your current ₹300 budget");
    const cart = await request(app).get("/api/cart").set("authorization", `Bearer ${token}`);
    expect(cart.body.cart.items).toHaveLength(1);
    expect(cart.body.cart.items[0].quantity).toBe(1);
    expect(cart.body.cart.total).toBeLessThanOrEqual(300);
  });

  it("acknowledges checkout refusal and invalidates the pending confirmation", async () => {
    let call = 0;
    const provider: GenieProvider = {
      async plan() {
        call += 1;
        return call === 1 ? { intent: { action: "preview" } } : { intent: { action: "confirm" } };
      },
    };
    const { app, token } = await fixture(provider);
    await request(app).post("/api/cart/items").set("authorization", `Bearer ${token}`).send({ dishId: "D0695", quantity: 1 }).expect(201);
    const preview = await chat(app, token, "show the final order summary");
    const refusal = await chat(app, token, "No, I'm not ready to order yet.", preview.conversationId);
    expect(refusal.tools).toEqual([]);
    expect(refusal.assistant).toContain("will not place the order");
    const later = await chat(app, token, "Okay, place the order now.", refusal.conversationId);
    expect(later.tools).toEqual([expect.objectContaining({ tool: "preview_order" })]);
    expect(later.assistant).toContain("Your order preview");
    const orders = await request(app).get("/api/orders").set("authorization", `Bearer ${token}`);
    expect(orders.body.orders).toEqual([]);
  });

  it("keeps distinct dish IDs when comparing multiple dishes from one restaurant", async () => {
    let call = 0;
    const provider: GenieProvider = {
      async plan() {
        call += 1;
        return call === 1
          ? { intent: { action: "search", query: "chicken biryani", constraints: { maxPrice: 400 } } }
          : { intent: { action: "compare", resultCount: 4, ranking: "highest_rated" } };
      },
    };
    const { app, token } = await fixture(provider);
    const search = await chat(app, token, "find chicken biryani under 400");
    const comparison = await chat(app, token, "show four options", search.conversationId);
    expect(comparison.assistant).toContain("matching options");
    expect(comparison.assistant.match(/^\d+\./gm)?.length).toBe(4);
  });

  it("keeps restaurant identity separate from the food query", async () => {
    const provider: GenieProvider = {
      async plan() {
        return {
          intent: {
            action: "search",
            query: "veg dum biryani",
            scope: "new",
            constraints: { city: "Hyderabad", restaurant: "Masala Point 100" },
          },
        };
      },
    };
    const { app, token } = await fixture(provider);
    const result = await chat(app, token, "Show me all Veg Dum Biryani options available at Masala Point 100.");
    expect(result.tools[0]).toMatchObject({
      tool: "search_restaurants",
      arguments: { query: "veg dum biryani", restaurantName: "Masala Point 100" },
    });
    expect(result.assistant).toContain("Masala Point 100");
    expect(result.assistant).not.toContain("could not find a safe matching");
  });

  it("resolves a named cart item using dish and restaurant fragments", async () => {
    let call = 0;
    const provider: GenieProvider = {
      async plan() {
        call += 1;
        return call === 1
          ? { intent: { action: "search", query: "chicken biryani", constraints: { city: "Hyderabad" } } }
          : {
              intent: {
                action: "update_quantity",
                reference: { type: "named", name: "chicken biryani", restaurant: "Urban Express 28" },
                quantity: 2,
              },
            };
      },
    };
    const { app, token } = await fixture(provider);
    const search = await chat(app, token, "Find chicken biryani in Hyderabad.");
    await request(app).post("/api/cart/items").set("authorization", `Bearer ${token}`).send({ dishId: "D0695", quantity: 1 }).expect(201);
    const changed = await chat(app, token, "Change the Urban Express 28 chicken biryani quantity to two.", search.conversationId);
    expect(changed.tools[0]).toMatchObject({
      tool: "add_to_cart",
      arguments: { operation: "set_quantity", dishId: "D0695", quantity: 2 },
    });
    const cart = await request(app).get("/api/cart").set("authorization", `Bearer ${token}`);
    expect(cart.body.cart.items).toEqual([expect.objectContaining({ dishId: "D0695", quantity: 2 })]);
  });

  it("recovers a read-only food search when the provider carries forward a stale cancellation", async () => {
    const provider: GenieProvider = {
      async plan() {
        return { intent: { action: "cancel" } };
      },
    };
    const { app, token } = await fixture(provider);
    const result = await chat(app, token, "biriyani");
    expect(result.tools[0]).toMatchObject({ tool: "search_restaurants", arguments: { query: "biryani" } });
    expect(result.tools.some((tool) => tool.tool === "cancel_order")).toBe(false);
  });

  it("invalidates checkout confirmation on cancellation and requires a fresh preview", async () => {
    let calls = 0;
    const provider: GenieProvider = {
      async plan() {
        calls += 1;
        return calls === 1
          ? { intent: { action: "search", query: "chicken biryani", constraints: { city: "Hyderabad" } } }
          : calls === 2
            ? { intent: { action: "add", reference: { type: "position", value: 1 }, quantity: 1 } }
            : calls === 3
              ? { intent: { action: "preview" } }
              : calls === 4
                ? { intent: { action: "cancel" } }
                : { intent: { action: "confirm" } };
      },
    };
    const { app, token } = await fixture(provider);
    const search = await chat(app, token, "Find chicken biryani in Hyderabad.");
    await chat(app, token, "Add the first result to my cart", search.conversationId);
    const preview = await chat(app, token, "Preview my order", search.conversationId);
    expect(preview.tools[0]).toMatchObject({ tool: "preview_order" });
    const cancelled = await chat(app, token, "I don't want to place it yet; cancel this checkout.", preview.conversationId);
    expect(cancelled.tools.some((tool) => tool.tool === "cancel_order")).toBe(false);
    expect(cancelled.assistant).toContain("will not place the order");
    const recovered = await chat(app, token, "Okay, place the order now.", cancelled.conversationId);
    expect(recovered.tools[0]).toMatchObject({ tool: "preview_order" });
    expect(recovered.tools.some((tool) => tool.tool === "place_order")).toBe(false);
  });
});
