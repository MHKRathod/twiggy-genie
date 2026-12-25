import type { MemoryStore } from "./store.js";
import type { OrderStatus } from "./types.js";

const transitions: OrderStatus[] = ["PLACED", "ACCEPTED", "PREPARING", "OUT_FOR_DELIVERY", "DELIVERED"];

export async function advanceOrderLifecycle(store: MemoryStore, nowMs = Date.now(), stageIntervalMs = 10_000) {
  let advanced = 0;
  for (const order of store.orders.values()) {
    if (order.cancelledAt || order.status === "DELIVERED") continue;
    const elapsedStages = Math.floor(Math.max(0, nowMs - Date.parse(order.createdAt)) / stageIntervalMs);
    const targetIndex = Math.min(transitions.length - 1, elapsedStages);
    let currentIndex = transitions.indexOf(order.status);
    while (currentIndex < targetIndex) {
      const next = transitions[currentIndex + 1];
      const updated = store.persistence?.transitionOrder
        ? await store.persistence.transitionOrder(order.userId, order.id, next, new Date(nowMs).toISOString())
        : store.transition(order, next)
          ? order
          : null;
      if (!updated) break;
      Object.assign(order, updated);
      currentIndex = transitions.indexOf(order.status);
      advanced += 1;
    }
  }
  return advanced;
}

export function startOrderLifecycle(store: MemoryStore) {
  const intervalMs = Math.max(1000, Number(process.env.ORDER_LIFECYCLE_INTERVAL_MS ?? 10_000));
  const timer = setInterval(() => void advanceOrderLifecycle(store, Date.now(), intervalMs), intervalMs);
  timer.unref?.();
  return () => clearInterval(timer);
}
