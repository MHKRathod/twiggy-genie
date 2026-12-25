import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp, timeOfDayForHour } from "../apps/server/src/app.js";
import { normalizeHinglish } from "../apps/server/src/genie.js";
import { attachMcp } from "../apps/server/src/mcp.js";
import { loadDataset } from "../apps/server/src/data.js";
import { MemoryStore } from "../apps/server/src/store.js";
import { afterEach } from "vitest";

const servers: Array<ReturnType<ReturnType<typeof createApp>["listen"]>> = [];
afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => new Promise<void>((resolve) => server.close(() => resolve()))));
});

describe("Phase 9 bonus foundations", () => {
  it("normalizes general Hinglish food-commerce terms without changing the original message", () => {
    const normalized = normalizeHinglish("Bhai, 300 rupaye ke andar kuch veg khana batao");
    expect(normalized).toContain("under");
    expect(normalized).toContain("vegetarian");
    expect(normalized).toContain("food");
    expect(normalized).toContain("recommend");
    expect(normalized).not.toContain("rupaye");
  });

  it("maps India meal periods deterministically", () => {
    expect(timeOfDayForHour(8)).toBe("breakfast");
    expect(timeOfDayForHour(13)).toBe("lunch");
    expect(timeOfDayForHour(17)).toBe("evening snacks");
    expect(timeOfDayForHour(21)).toBe("dinner");
  });

  it("returns time-aware suggestions from safe real dataset records", async () => {
    const app = createApp();
    const token = (
      await request(app)
        .post("/api/eval/token")
        .send({ diet: "jain", allergens: ["peanut"], city: "Bengaluru", budget: 500 })
        .expect(201)
    ).body.token as string;
    const response = await request(app).get("/api/suggestions?timezone=Asia%2FKolkata").set("Authorization", `Bearer ${token}`).expect(200);
    expect(["breakfast", "lunch", "evening snacks", "dinner"]).toContain(response.body.timeOfDay);
    expect(response.body.results.length).toBeGreaterThan(0);
    expect(response.body.results.every((item: any) => item.restaurant.city === "Bengaluru")).toBe(true);
    expect(response.body.results.every((item: any) => item.dish.jain_friendly && item.dish.price <= 500)).toBe(true);
    expect(response.body.results.every((item: any) => !item.dish.allergens.includes("peanut"))).toBe(true);
  });

  it("routes representative Hinglish requests through the same authenticated MCP path", async () => {
    const store = new MemoryStore(loadDataset());
    const app = createApp(store);
    attachMcp(app, store);
    const server = app.listen(0);
    servers.push(server);
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const token = (
      await request(app).post("/api/eval/token").send({ diet: "veg", allergens: [], city: "Bengaluru", budget: 500 }).expect(201)
    ).body.token as string;
    const chat = async (message: string, conversationId?: string) => {
      const response = await fetch(`http://127.0.0.1:${(server.address() as { port: number }).port}/api/chat`, {
        method: "POST",
        headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
        body: JSON.stringify({ message, ...(conversationId ? { conversationId } : {}) }),
      });
      const text = await response.text();
      return {
        text,
        conversationId: JSON.parse(text.match(/event: done\ndata: (.+)/)?.[1] ?? "{}").conversationId as string,
      };
    };
    const search = await chat("Bhai, 300 rupaye ke andar kuch veg khana batao");
    expect(search.text).toContain('"tool":"search_restaurants"');
    expect(search.text).toContain('"maxPrice":300');
    const added = await chat("Pehla wala cart mein add karo", search.conversationId);
    expect(added.text).toContain('"tool":"add_to_cart"');
    const quantity = await chat("Do kar do", search.conversationId);
    expect(quantity.text).toContain('"operation":"set_quantity"');
    const cleared = await chat("Cart khali karo", search.conversationId);
    expect(cleared.text).toContain('"operation":"clear"');
  });
});
