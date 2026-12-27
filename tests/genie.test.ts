import express from "express";
import request from "supertest";
import { afterEach, describe, expect, it } from "vitest";
import { createApp } from "../apps/server/src/app.js";
import { attachMcp } from "../apps/server/src/mcp.js";
import { loadDataset } from "../apps/server/src/data.js";
import { MemoryStore } from "../apps/server/src/store.js";

const servers: Array<ReturnType<express.Application["listen"]>> = [];

afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => new Promise<void>((resolve) => server.close(() => resolve()))));
});

async function chat(baseUrl: string, token: string, message: string, conversationId?: string) {
  const response = await fetch(`${baseUrl}/api/chat`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({ message, ...(conversationId ? { conversationId } : {}) }),
  });
  return { status: response.status, text: await response.text() };
}

describe("Genie authenticated chat", () => {
  it("fails closed instead of silently using the mock provider when Gemini mode is configured without a key", () => {
    const previous = { provider: process.env.LLM_PROVIDER, key: process.env.LLM_API_KEY, model: process.env.LLM_MODEL };
    process.env.LLM_PROVIDER = "gemini";
    process.env.LLM_API_KEY = "PASTE_GEMINI_API_KEY_HERE";
    process.env.LLM_MODEL = "gemini-3.5-flash-lite";
    try {
      expect(() => createApp(new MemoryStore(loadDataset()))).toThrow("LLM_PROVIDER_NOT_CONFIGURED");
    } finally {
      if (previous.provider === undefined) delete process.env.LLM_PROVIDER;
      else process.env.LLM_PROVIDER = previous.provider;
      if (previous.key === undefined) delete process.env.LLM_API_KEY;
      else process.env.LLM_API_KEY = previous.key;
      if (previous.model === undefined) delete process.env.LLM_MODEL;
      else process.env.LLM_MODEL = previous.model;
    }
  });

  it("uses the real MCP client for search, cart, preview, and explicit placement", async () => {
    const store = new MemoryStore(loadDataset());
    const app = createApp(store);
    attachMcp(app, store);
    const server = app.listen(0);
    servers.push(server);
    await new Promise<void>((resolve) => server.once("listening", () => resolve()));
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("Server did not bind");
    const baseUrl = `http://127.0.0.1:${address.port}`;
    const tokenResponse = await request(app)
      .post("/api/eval/token")
      .send({ diet: "veg", allergens: ["peanut"], city: "Bengaluru", budget: 500 });
    const token = tokenResponse.body.token as string;
    const search = await chat(baseUrl, token, "Find vegetarian food in Bengaluru under 500");
    expect(search.status).toBe(200);
    expect(search.text).toContain("event: tool_started");
    expect(search.text).toContain('"tool":"search_restaurants"');
    expect(search.text).toContain("event: done");
    const conversationId = JSON.parse(search.text.match(/event: done\ndata: (.+)/)?.[1] ?? "{}").conversationId as string;
    const add = await chat(baseUrl, token, "add the first one", conversationId);
    expect(add.text).toContain('"tool":"add_to_cart"');
    const preview = await chat(baseUrl, token, "preview my order", conversationId);
    expect(preview.text).toContain('"tool":"preview_order"');
    expect(preview.text).toContain("Please explicitly confirm");
    const placed = await chat(baseUrl, token, "Yes, I confirm. Place this order.", conversationId);
    expect(placed.text).toContain('"tool":"place_order"');
    expect(placed.text).toContain("Order placed successfully");
  });

  it("does not leak a conversation across authenticated users", async () => {
    const store = new MemoryStore(loadDataset());
    const app = createApp(store);
    attachMcp(app, store);
    const server = app.listen(0);
    servers.push(server);
    await new Promise<void>((resolve) => server.once("listening", () => resolve()));
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("Server did not bind");
    const baseUrl = `http://127.0.0.1:${address.port}`;
    const first = await request(app).post("/api/eval/token").send({ diet: "veg", allergens: [], city: "Bengaluru" });
    const second = await request(app).post("/api/eval/token").send({ diet: "jain", allergens: [], city: "Mumbai" });
    const initial = await chat(baseUrl, first.body.token, "Find vegetarian food in Bengaluru");
    const conversationId = JSON.parse(initial.text.match(/event: done\ndata: (.+)/)?.[1] ?? "{}").conversationId as string;
    const leaked = await chat(baseUrl, second.body.token, "show my cart", conversationId);
    expect(leaked.text).toContain("CONVERSATION_NOT_FOUND");
  });
});
