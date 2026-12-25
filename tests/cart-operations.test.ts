import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import express from "express";
import request from "supertest";
import { afterEach, describe, expect, it } from "vitest";
import { createApp } from "../apps/server/src/app.js";
import { attachMcp } from "../apps/server/src/mcp.js";
import { loadDataset } from "../apps/server/src/data.js";
import { MemoryStore } from "../apps/server/src/store.js";

const servers: Array<ReturnType<express.Application["listen"]>> = [];
afterEach(async () => Promise.all(servers.splice(0).map((server) => new Promise<void>((resolve) => server.close(() => resolve())))));

async function clientForCart() {
  const store = new MemoryStore(loadDataset());
  const app = createApp(store);
  attachMcp(app, store);
  const server = app.listen(0);
  servers.push(server);
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const token = (await request(app).post("/api/eval/token").send({ diet: "veg", allergens: [], city: "Bengaluru", budget: 5000 })).body
    .token as string;
  const transport = new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${(server.address() as { port: number }).port}/mcp`), {
    requestInit: { headers: { authorization: `Bearer ${token}` } },
  });
  const client = new Client({ name: "phase8-cart-test", version: "1" });
  await client.connect(transport);
  return client;
}

function cartOf(response: any) {
  return (response.structuredContent as { result: { cart: { items: Array<{ dishId: string; quantity: number }> } } }).result.cart;
}

describe("Phase 8 MCP natural cart mutations", () => {
  it("supports quantity, indexed removal, and clearing without changing the tool count", async () => {
    const client = await clientForCart();
    const secondDishId = loadDataset().dishes.find(
      (dish) => dish.restaurant_id === "R001" && dish.id !== "D0001" && dish.veg_type === "veg",
    )!.id;
    const tools = await client.listTools();
    expect(tools.tools).toHaveLength(8);
    await client.callTool({ name: "add_to_cart", arguments: { dishId: "D0001", quantity: 1 } });
    const second = await client.callTool({ name: "add_to_cart", arguments: { dishId: secondDishId, quantity: 1 } });
    expect(second.isError).not.toBe(true);
    expect(cartOf(second).items).toHaveLength(2);
    const removed = await client.callTool({ name: "add_to_cart", arguments: { operation: "remove", itemIndex: 1 } });
    expect(cartOf(removed).items.map((item) => item.dishId)).toEqual(["D0001"]);
    const set = await client.callTool({ name: "add_to_cart", arguments: { operation: "set_quantity", dishId: "D0001", quantity: 2 } });
    expect(cartOf(set).items[0].quantity).toBe(2);
    const cleared = await client.callTool({ name: "add_to_cart", arguments: { operation: "clear" } });
    expect(cartOf(cleared).items).toEqual([]);
    await client.close();
  });
});
