import { describe, expect, it } from "vitest";
import { advanceOrderLifecycle } from "../apps/server/src/order-lifecycle.js";
import { loadDataset } from "../apps/server/src/data.js";
import { MemoryStore } from "../apps/server/src/store.js";

describe("Phase 8 order lifecycle reliability", () => {
  it("progresses through every lifecycle state and persists timestamps", async () => {
    const store = new MemoryStore(loadDataset());
    const user = store.createUser({ email: "lifecycle@example.com", passwordHash: "x", city: "Bengaluru", diet: "veg", allergens: [] });
    const createdAt = new Date(Date.now() - 45_000).toISOString();
    const order = {
      id: "00000000-0000-4000-8000-000000000001",
      userId: user.id,
      restaurantId: "R001",
      items: [],
      total: 0,
      etaMinutes: 10,
      status: "PLACED" as const,
      createdAt,
      updatedAt: createdAt,
      idempotencyKey: "lifecycle-test",
    };
    store.createOrder(order);
    await advanceOrderLifecycle(store, Date.now(), 10_000);
    expect(order.status).toBe("DELIVERED");
    expect(order.updatedAt).not.toBe(createdAt);
  });

  it("never advances a cancelled order", async () => {
    const store = new MemoryStore(loadDataset());
    const user = store.createUser({ email: "cancelled@example.com", passwordHash: "x", city: "Bengaluru", diet: "veg", allergens: [] });
    const createdAt = new Date(Date.now() - 45_000).toISOString();
    const order = {
      id: "00000000-0000-4000-8000-000000000002",
      userId: user.id,
      restaurantId: "R001",
      items: [],
      total: 0,
      etaMinutes: 10,
      status: "PLACED" as const,
      createdAt,
      updatedAt: createdAt,
      idempotencyKey: "cancelled-test",
      cancelledAt: new Date().toISOString(),
    };
    store.createOrder(order);
    await advanceOrderLifecycle(store, Date.now(), 10_000);
    expect(order.status).toBe("PLACED");
  });
});
