import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../apps/server/src/app.js";

describe("Phase 2 deterministic Commerce vertical slice", () => {
  it("returns the exact eval token contract and creates isolated fresh users", async () => {
    const app = createApp();
    const first = await request(app)
      .post("/api/eval/token")
      .send({ diet: "jain", allergens: ["peanut"], city: "Mumbai", budget: 450 });
    const second = await request(app).post("/api/eval/token").send({ diet: "veg", allergens: [], city: "Delhi" });
    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    expect(Object.keys(first.body)).toEqual(["token"]);
    expect(Object.keys(second.body)).toEqual(["token"]);
    const firstProfile = await request(app).get("/api/profile").set("Authorization", `Bearer ${first.body.token}`);
    const secondProfile = await request(app).get("/api/profile").set("Authorization", `Bearer ${second.body.token}`);
    expect(firstProfile.body.user.id).not.toBe(secondProfile.body.user.id);
    expect(firstProfile.body.user.city).toBe("Mumbai");
    expect(firstProfile.body.user.diet).toBe("jain");
    expect(secondProfile.body.user.city).toBe("Delhi");
    expect(secondProfile.body.user.diet).toBe("veg");
    const firstCart = await request(app).get("/api/cart").set("Authorization", `Bearer ${first.body.token}`);
    const secondCart = await request(app).get("/api/cart").set("Authorization", `Bearer ${second.body.token}`);
    expect(firstCart.body.cart.items).toEqual([]);
    expect(secondCart.body.cart.items).toEqual([]);
  });

  it("supports signup, login, profile retrieval, and authenticated menus", async () => {
    const app = createApp();
    const signup = await request(app)
      .post("/api/auth/signup")
      .send({
        email: "person@example.com",
        password: "safe-password-123",
        profile: { city: "Bengaluru", diet: "eggetarian", allergens: ["peanut"], budget: 800, address: "MG Road" },
      });
    expect(signup.status).toBe(201);
    expect(signup.body.user.passwordHash).toBeUndefined();
    const login = await request(app).post("/api/auth/login").send({ email: "person@example.com", password: "safe-password-123" });
    expect(login.status).toBe(200);
    const profile = await request(app).get("/api/profile").set("Authorization", `Bearer ${login.body.token}`);
    expect(profile.status).toBe(200);
    expect(profile.body.user.diet).toBe("eggetarian");
    const menu = await request(app).get("/api/restaurants/R001/menu").set("Authorization", `Bearer ${login.body.token}`);
    expect(menu.status).toBe(200);
    expect(menu.body.menu).toHaveLength(25);
  });

  it("isolates evaluation users and completes a safe order lifecycle", async () => {
    const app = createApp();
    const first = await request(app)
      .post("/api/eval/token")
      .send({ diet: "veg", allergens: ["peanut"], city: "Bengaluru", budget: 500 });
    const second = await request(app).post("/api/eval/token").send({ diet: "veg", allergens: [], city: "Bengaluru", budget: 500 });
    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    const token = first.body.token as string;
    const otherToken = second.body.token as string;

    const search = await request(app)
      .get("/api/restaurants/search")
      .set("Authorization", `Bearer ${token}`)
      .query({ city: "Bengaluru", diet: "veg", excludeAllergens: "peanut", maxPrice: 500 });
    expect(search.status).toBe(200);
    expect(search.body.results.length).toBeGreaterThan(0);
    expect(
      search.body.results.flatMap((result: any) => result.matchingDishes).every((dish: any) => !dish.allergens.includes("peanut")),
    ).toBe(true);

    const unsafe = await request(app)
      .post("/api/cart/items")
      .set("Authorization", `Bearer ${token}`)
      .send({ dishId: "D0010", quantity: 1 });
    expect(unsafe.status).toBe(409);
    expect(["ALLERGEN_CONFLICT", "DIET_CONFLICT"]).toContain(unsafe.body.error.code);

    const add = await request(app).post("/api/cart/items").set("Authorization", `Bearer ${token}`).send({ dishId: "D0001", quantity: 1 });
    expect(add.status).toBe(201);
    expect(add.body.cart.total).toBe(343);
    const preview = await request(app).post("/api/orders/preview").set("Authorization", `Bearer ${token}`).send();
    expect(preview.status).toBe(201);
    expect(preview.body.confirmationId).toEqual(expect.any(String));

    const missingConfirmation = await request(app)
      .post("/api/orders/place")
      .set("Authorization", `Bearer ${token}`)
      .send({ confirmationId: preview.body.confirmationId, explicitConfirmation: false });
    expect(missingConfirmation.status).toBe(400);

    const placed = await request(app)
      .post("/api/orders/place")
      .set("Authorization", `Bearer ${token}`)
      .send({ confirmationId: preview.body.confirmationId, explicitConfirmation: true });
    expect(placed.status).toBe(201);
    expect(placed.body.order.status).toBe("PLACED");

    const replay = await request(app)
      .post("/api/orders/place")
      .set("Authorization", `Bearer ${token}`)
      .send({ confirmationId: preview.body.confirmationId, explicitConfirmation: true });
    expect(replay.status).toBe(409);
    const tracked = await request(app).get(`/api/orders/${placed.body.order.id}`).set("Authorization", `Bearer ${token}`);
    expect(tracked.status).toBe(200);
    const crossUser = await request(app).get(`/api/orders/${placed.body.order.id}`).set("Authorization", `Bearer ${otherToken}`);
    expect(crossUser.status).toBe(404);
  });

  it("requires a separate high-value approval nonce", async () => {
    const app = createApp();
    const tokenResponse = await request(app).post("/api/eval/token").send({ diet: "veg", allergens: [], city: "Bengaluru", budget: 5000 });
    const token = tokenResponse.body.token as string;
    await request(app).post("/api/cart/items").set("Authorization", `Bearer ${token}`).send({ dishId: "D0001", quantity: 7 });
    const preview = await request(app).post("/api/orders/preview").set("Authorization", `Bearer ${token}`).send();
    expect(preview.body.requiresHighValueConfirmation).toBe(true);
    const bypass = await request(app)
      .post("/api/orders/place")
      .set("Authorization", `Bearer ${token}`)
      .send({ confirmationId: preview.body.confirmationId, explicitConfirmation: true });
    expect(bypass.status).toBe(409);
    expect(bypass.body.error.code).toBe("HIGH_VALUE_APPROVAL_REQUIRED");
    const approval = await request(app)
      .post("/api/orders/approve")
      .set("Authorization", `Bearer ${token}`)
      .send({ confirmationId: preview.body.confirmationId, explicitConfirmation: true });
    expect(approval.status).toBe(201);
    const placed = await request(app)
      .post("/api/orders/place")
      .set("Authorization", `Bearer ${token}`)
      .send({ confirmationId: preview.body.confirmationId, explicitConfirmation: true, approvalNonce: approval.body.approvalNonce });
    expect(placed.status).toBe(201);
  });

  it("rejects invalid order transitions", async () => {
    const app = createApp();
    const tokenResponse = await request(app).post("/api/eval/token").send({ diet: "veg", allergens: [], city: "Bengaluru", budget: 500 });
    const token = tokenResponse.body.token as string;
    await request(app).post("/api/cart/items").set("Authorization", `Bearer ${token}`).send({ dishId: "D0001", quantity: 1 });
    const preview = await request(app).post("/api/orders/preview").set("Authorization", `Bearer ${token}`).send();
    const placed = await request(app)
      .post("/api/orders/place")
      .set("Authorization", `Bearer ${token}`)
      .send({ confirmationId: preview.body.confirmationId, explicitConfirmation: true });
    const invalid = await request(app)
      .post(`/api/orders/${placed.body.order.id}/status`)
      .set("Authorization", `Bearer ${token}`)
      .send({ status: "DELIVERED" });
    expect(invalid.status).toBe(409);
  });

  it("cancels only eligible orders without fabricating DELIVERED status", async () => {
    const app = createApp();
    const tokenResponse = await request(app).post("/api/eval/token").send({ diet: "veg", allergens: [], city: "Bengaluru", budget: 500 });
    const token = tokenResponse.body.token as string;
    await request(app).post("/api/cart/items").set("Authorization", `Bearer ${token}`).send({ dishId: "D0001", quantity: 1 });
    const preview = await request(app).post("/api/orders/preview").set("Authorization", `Bearer ${token}`).send();
    const placed = await request(app)
      .post("/api/orders/place")
      .set("Authorization", `Bearer ${token}`)
      .send({ confirmationId: preview.body.confirmationId, explicitConfirmation: true });
    const cancelled = await request(app).post(`/api/orders/${placed.body.order.id}/cancel`).set("Authorization", `Bearer ${token}`).send();
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.cancelled).toBe(true);
    expect(cancelled.body.order.status).toBe("PLACED");
    expect(cancelled.body.order.cancelledAt).toEqual(expect.any(String));
    const invalidAdvance = await request(app)
      .post(`/api/orders/${placed.body.order.id}/status`)
      .set("Authorization", `Bearer ${token}`)
      .send({ status: "ACCEPTED" });
    expect(invalidAdvance.status).toBe(409);
  });
});
