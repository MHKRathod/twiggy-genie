import request from "supertest";
import { afterEach, describe, expect, it } from "vitest";
import { createApp } from "../apps/server/src/app.js";
import { attachMcp } from "../apps/server/src/mcp.js";
import { loadDataset } from "../apps/server/src/data.js";
import { MemoryStore } from "../apps/server/src/store.js";

const servers: Array<ReturnType<ReturnType<typeof createApp>["listen"]>> = [];

afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => new Promise<void>((resolve) => server.close(() => resolve()))));
});

async function createChatUser(profile: {
  diet: "veg" | "jain" | "eggetarian" | "nonveg";
  city: string;
  budget?: number;
  allergens?: string[];
}) {
  const store = new MemoryStore(loadDataset());
  const app = createApp(store);
  attachMcp(app, store);
  const server = app.listen(0);
  servers.push(server);
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const tokenResponse = await request(app)
    .post("/api/eval/token")
    .send({ allergens: [], ...profile });
  return { baseUrl: `http://127.0.0.1:${(server.address() as { port: number }).port}`, token: tokenResponse.body.token as string };
}

async function chat(baseUrl: string, token: string, message: string, conversationId?: string) {
  const response = await fetch(`${baseUrl}/api/chat`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({ message, ...(conversationId ? { conversationId } : {}) }),
  });
  const text = await response.text();
  const done = text.match(/event: done\ndata: (.+)/)?.[1];
  const assistant = text.match(/event: assistant_message\ndata: (.+)/)?.[1];
  const toolResult = text.match(/event: tool_result\ndata: (.+)/)?.[1];
  return {
    status: response.status,
    text,
    conversationId: done ? (JSON.parse(done).conversationId as string) : undefined,
    assistant: assistant ? (JSON.parse(assistant).content as string) : "",
    result: toolResult ? JSON.parse(toolResult).result : undefined,
  };
}

describe("search relevance and multi-turn constraints", () => {
  it.each([
    ["biryani", "Biryani", "Hyderabad"],
    ["biriyani", "Biryani", "Hyderabad"],
    ["dosa", "Dosa", "Bengaluru"],
    ["paneer", "Paneer", "Bengaluru"],
  ])("finds %s by dish name instead of retaining stale results", async (query, expected, city) => {
    const { baseUrl, token } = await createChatUser({ diet: "veg", city });
    const response = await chat(baseUrl, token, query);
    expect(response.status).toBe(200);
    expect(response.text).toContain('"tool":"search_restaurants"');
    expect(response.assistant).toContain(expected);
    expect(response.assistant).not.toContain("Idli Sambar");
    expect(
      response.result.results
        .flatMap((item: any) => item.matchingDishes)
        .some((dish: any) => dish.name.toLowerCase().includes(expected.toLowerCase())),
    ).toBe(true);
  });

  it("handles spicy, dairy-free, and Jain constraints through authoritative results", async () => {
    const spicy = await createChatUser({ diet: "veg", city: "Bengaluru" });
    const spicyResponse = await chat(spicy.baseUrl, spicy.token, "Find spicy food");
    expect(spicyResponse.result.results.length).toBeGreaterThan(0);
    expect(spicyResponse.result.results.flatMap((item: any) => item.matchingDishes).every((dish: any) => dish.spice_level >= 4)).toBe(true);

    const dairyFree = await createChatUser({ diet: "veg", city: "Bengaluru" });
    const dairyResponse = await chat(dairyFree.baseUrl, dairyFree.token, "Find dairy-free food");
    expect(
      dairyResponse.result.results.flatMap((item: any) => item.matchingDishes).every((dish: any) => !dish.allergens.includes("dairy")),
    ).toBe(true);

    const jain = await createChatUser({ diet: "jain", city: "Bengaluru", budget: 500 });
    const jainResponse = await chat(jain.baseUrl, jain.token, "Find Jain food in Bengaluru under 500");
    expect(
      jainResponse.result.results.flatMap((item: any) => item.matchingDishes).every((dish: any) => dish.jain_friendly && dish.price <= 500),
    ).toBe(true);
  });

  it("switches food preferences across turns and clears stale search state on no-match", async () => {
    const { baseUrl, token } = await createChatUser({ diet: "veg", city: "Bengaluru" });
    const first = await chat(baseUrl, token, "dosa");
    const switched = await chat(baseUrl, token, "Now show paneer in Bengaluru", first.conversationId);
    expect(switched.assistant).toContain("Paneer");
    expect(switched.assistant).not.toContain("Top match: Mysore Masala Dosa");
    const noMatch = await chat(baseUrl, token, "pizza", first.conversationId);
    expect(noMatch.assistant).toContain("could not find a safe matching dish or restaurant");
    expect(noMatch.assistant).not.toContain("Idli Sambar");
  });

  it("asks for a useful clarification instead of letting ambiguous requests inspect an empty cart", async () => {
    const { baseUrl, token } = await createChatUser({ diet: "veg", city: "Delhi" });
    const broad = await chat(baseUrl, token, "something nice");
    expect(broad.assistant).toContain("What would you like today");
    expect(broad.text).not.toContain('"tool":"search_restaurants"');
    const quantity = await chat(baseUrl, token, "make it two");
    expect(quantity.assistant).toContain("Which dish should I make two of");
    expect(quantity.text).not.toContain('"tool":"view_cart"');
  });

  it("applies natural quantity, named removal, and clear-cart requests through MCP", async () => {
    const { baseUrl, token } = await createChatUser({ diet: "veg", city: "Bengaluru", budget: 100000 });
    const search = await chat(baseUrl, token, "dosa");
    const added = await chat(baseUrl, token, "add the first one", search.conversationId);
    const doubled = await chat(baseUrl, token, "make it two", search.conversationId);
    expect(doubled.text).toContain('"tool":"add_to_cart"');
    expect(doubled.text).toContain('"operation":"set_quantity"');
    const cartAfterQuantity = await fetch(`${baseUrl}/api/cart`, { headers: { authorization: `Bearer ${token}` } }).then((response) =>
      response.json(),
    );
    expect(cartAfterQuantity.cart.items[0].quantity).toBe(2);
    const removed = await chat(baseUrl, token, `remove the ${cartAfterQuantity.cart.items[0].name}`, search.conversationId);
    expect(removed.text).toContain('"tool":"add_to_cart"');
    const cleared = await chat(baseUrl, token, "clear my cart", search.conversationId);
    expect(cleared.text).toContain('"tool":"add_to_cart"');
    const cartAfterClear = await fetch(`${baseUrl}/api/cart`, { headers: { authorization: `Bearer ${token}` } }).then((response) =>
      response.json(),
    );
    expect(cartAfterClear.cart.items).toEqual([]);
    expect(added.status).toBe(200);
  });
});
