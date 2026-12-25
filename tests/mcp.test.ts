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

afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => new Promise<void>((resolve) => server.close(() => resolve()))));
});

describe("MCP Streamable HTTP", () => {
  it("initializes, discovers exactly eight tools, and enforces profile safety", async () => {
    const store = new MemoryStore(loadDataset());
    const app = createApp(store);
    attachMcp(app, store);
    const server = app.listen(0);
    servers.push(server);
    await new Promise<void>((resolve) => server.once("listening", () => resolve()));
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("Test server did not bind to a port");
    const baseUrl = `http://127.0.0.1:${address.port}`;
    const evalToken = await request(app)
      .post("/api/eval/token")
      .send({ diet: "veg", allergens: ["peanut"], city: "Bengaluru" })
      .expect(201);
    const transport = new StreamableHTTPClientTransport(new URL(`${baseUrl}/mcp`), {
      requestInit: { headers: { Authorization: `Bearer ${evalToken.body.token}` } },
    });
    const client = new Client({ name: "twiggy-genie-test-client", version: "1.0.0" });
    await client.connect(transport);
    const tools = await client.listTools();
    expect(tools.tools.map((tool) => tool.name)).toEqual([
      "search_restaurants",
      "get_menu",
      "add_to_cart",
      "view_cart",
      "preview_order",
      "place_order",
      "track_order",
      "cancel_order",
    ]);
    const search = await client.callTool({ name: "search_restaurants", arguments: { city: "Bengaluru", excludeAllergens: ["peanut"] } });
    expect(search.isError).not.toBe(true);
    const unsafe = await client.callTool({ name: "add_to_cart", arguments: { dishId: "D0010", quantity: 1 } });
    expect(unsafe.isError).toBe(true);
    expect(JSON.stringify(unsafe)).toContain("ALLERGEN_CONFLICT");
    const menu = await client.callTool({ name: "get_menu", arguments: { restaurantId: "R001" } });
    expect(menu.isError).not.toBe(true);
    const added = await client.callTool({ name: "add_to_cart", arguments: { dishId: "D0001", quantity: 1 } });
    expect(added.isError).not.toBe(true);
    const viewed = await client.callTool({ name: "view_cart", arguments: {} });
    expect(viewed.isError).not.toBe(true);
    const preview = await client.callTool({ name: "preview_order", arguments: {} });
    expect(preview.isError).not.toBe(true);
    const confirmationId = (preview.structuredContent as { result: { confirmationId: string } }).result.confirmationId;
    const placed = await client.callTool({ name: "place_order", arguments: { confirmationId, explicitConfirmation: true } });
    expect(placed.isError).not.toBe(true);
    const orderId = (placed.structuredContent as { result: { order: { id: string } } }).result.order.id;
    const tracked = await client.callTool({ name: "track_order", arguments: { orderId } });
    expect(tracked.isError).not.toBe(true);
    const cancelled = await client.callTool({ name: "cancel_order", arguments: { orderId } });
    expect(cancelled.isError).not.toBe(true);
    await client.close();
  });

  it("persists MCP cart mutations before returning success", async () => {
    const store = new MemoryStore(loadDataset());
    const persistedCarts: Array<{ version: number; items: unknown[] }> = [];
    store.persistence = {
      persistCart: async (cart) => {
        persistedCarts.push(structuredClone({ version: cart.version, items: cart.items }));
      },
    };
    const app = createApp(store);
    attachMcp(app, store);
    const server = app.listen(0);
    servers.push(server);
    await new Promise<void>((resolve) => server.once("listening", () => resolve()));
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("Test server did not bind to a port");
    const baseUrl = `http://127.0.0.1:${address.port}`;
    const evalToken = await request(app).post("/api/eval/token").send({ diet: "veg", allergens: [], city: "Bengaluru" }).expect(201);
    const transport = new StreamableHTTPClientTransport(new URL(`${baseUrl}/mcp`), {
      requestInit: { headers: { Authorization: `Bearer ${evalToken.body.token}` } },
    });
    const client = new Client({ name: "mcp-persistence-test", version: "1.0.0" });
    await client.connect(transport);
    const added = await client.callTool({ name: "add_to_cart", arguments: { dishId: "D0001", quantity: 1 } });
    expect(added.isError).not.toBe(true);
    expect(persistedCarts.at(-1)).toMatchObject({ version: 1, items: [{ dishId: "D0001", quantity: 1 }] });
    await client.close();
  });

  it("rejects missing and invalid bearer tokens before MCP initialization", async () => {
    const store = new MemoryStore(loadDataset());
    const app = createApp(store);
    attachMcp(app, store);
    await request(app)
      .post("/mcp")
      .send({
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "test", version: "1" } },
      })
      .expect(401);
    await request(app)
      .post("/mcp")
      .set("Authorization", "Bearer invalid")
      .send({
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "test", version: "1" } },
      })
      .expect(401);
  });

  it("rejects a self-asserted high-value confirmation and requires the REST approval nonce", async () => {
    const store = new MemoryStore(loadDataset());
    const app = createApp(store);
    attachMcp(app, store);
    const server = app.listen(0);
    servers.push(server);
    await new Promise<void>((resolve) => server.once("listening", () => resolve()));
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("Test server did not bind to a port");
    const baseUrl = `http://127.0.0.1:${address.port}`;
    const tokenResponse = await request(app)
      .post("/api/eval/token")
      .send({ diet: "veg", allergens: [], city: "Bengaluru", budget: 5000 })
      .expect(201);
    const token = tokenResponse.body.token as string;
    const transport = new StreamableHTTPClientTransport(new URL(`${baseUrl}/mcp`), {
      requestInit: { headers: { Authorization: `Bearer ${token}` } },
    });
    const client = new Client({ name: "high-value-regression-client", version: "1.0.0" });
    await client.connect(transport);
    const added = await client.callTool({ name: "add_to_cart", arguments: { dishId: "D0001", quantity: 7 } });
    expect(added.isError).not.toBe(true);
    const preview = await client.callTool({ name: "preview_order", arguments: {} });
    expect(preview.isError).not.toBe(true);
    const confirmationId = (preview.structuredContent as { result: { confirmationId: string } }).result.confirmationId;
    const bypass = await client.callTool({
      name: "place_order",
      arguments: { confirmationId, explicitConfirmation: true, highValueExplicitConfirmation: true },
    });
    expect(bypass.isError).toBe(true);
    expect(JSON.stringify(bypass)).toContain("HIGH_VALUE_APPROVAL_REQUIRED");
    const approvalStage = await client.callTool({
      name: "place_order",
      arguments: { confirmationId, explicitConfirmation: true, stage: "approve" },
    });
    expect(approvalStage.isError).not.toBe(true);
    const restApproval = {
      body: (approvalStage.structuredContent as { result: { approvalNonce: string } }).result,
    };
    const placed = await client.callTool({
      name: "place_order",
      arguments: { confirmationId, explicitConfirmation: true, approvalNonce: restApproval.body.approvalNonce },
    });
    expect(placed.isError).not.toBe(true);
    await client.close();
  });
});
