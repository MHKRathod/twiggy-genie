import express from "express";
import request from "supertest";
import { afterEach, describe, expect, it } from "vitest";
import { createApp } from "../apps/server/src/app.js";

const servers: Array<ReturnType<express.Application["listen"]>> = [];
afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => new Promise<void>((resolve) => server.close(() => resolve()))));
});

async function placedOrder(app: ReturnType<typeof createApp>, token: string) {
  await request(app).post("/api/cart/items").set("Authorization", `Bearer ${token}`).send({ dishId: "D0001", quantity: 1 }).expect(201);
  const preview = await request(app).post("/api/orders/preview").set("Authorization", `Bearer ${token}`).send().expect(201);
  return request(app)
    .post("/api/orders/place")
    .set("Authorization", `Bearer ${token}`)
    .send({ confirmationId: preview.body.confirmationId, explicitConfirmation: true })
    .expect(201);
}

describe("premium product experience endpoints", () => {
  it("exposes user-isolated order history and profile-safe recommendations", async () => {
    const app = createApp();
    const tokenResponse = await request(app)
      .post("/api/eval/token")
      .send({ diet: "veg", allergens: ["peanut"], city: "Bengaluru", budget: 500 })
      .expect(201);
    const token = tokenResponse.body.token as string;
    const placed = await placedOrder(app, token);
    const history = await request(app).get("/api/orders").set("Authorization", `Bearer ${token}`).expect(200);
    expect(history.body.orders).toHaveLength(1);
    expect(history.body.orders[0].id).toBe(placed.body.order.id);
    const recommendations = await request(app).get("/api/recommendations").set("Authorization", `Bearer ${token}`).expect(200);
    expect(recommendations.body.historyCount).toBe(1);
    expect(recommendations.body.results.length).toBeGreaterThan(0);
    expect(recommendations.body.results.flatMap((item: any) => item.dish.allergens).includes("peanut")).toBe(false);
  });

  it("streams only the authenticated order owner’s current lifecycle state", async () => {
    const app = createApp();
    const first = await request(app).post("/api/eval/token").send({ diet: "veg", allergens: [], city: "Bengaluru" }).expect(201);
    const second = await request(app).post("/api/eval/token").send({ diet: "veg", allergens: [], city: "Bengaluru" }).expect(201);
    const placed = await placedOrder(app, first.body.token);
    const server = app.listen(0);
    servers.push(server);
    await new Promise<void>((resolve) => server.once("listening", () => resolve()));
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("Server did not bind");
    const response = await fetch(`http://127.0.0.1:${address.port}/api/orders/${placed.body.order.id}/stream`, {
      headers: { authorization: `Bearer ${first.body.token}` },
    });
    expect(response.status).toBe(200);
    const reader = response.body?.getReader();
    const firstChunk = await reader?.read();
    expect(new TextDecoder().decode(firstChunk?.value)).toContain('"status":"PLACED"');
    await reader?.cancel();
    await request(app).get(`/api/orders/${placed.body.order.id}/stream`).set("Authorization", `Bearer ${second.body.token}`).expect(404);
  });
});
