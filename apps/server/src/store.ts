import { createHash, randomBytes, randomUUID } from "node:crypto";
import type { Dataset } from "./data.js";
import type { Approval, Cart, Confirmation, Order, OrderStatus, User } from "./types.js";

export class MemoryStore {
  readonly users = new Map<string, User>();
  readonly usersByEmail = new Map<string, User>();
  readonly carts = new Map<string, Cart>();
  readonly confirmations = new Map<string, Confirmation>();
  readonly approvals = new Map<string, Approval>();
  readonly orders = new Map<string, Order>();
  constructor(readonly dataset: Dataset) {}
  createUser(input: Omit<User, "id" | "createdAt">): User {
    const user = { ...input, id: randomUUID(), createdAt: new Date().toISOString() };
    this.users.set(user.id, user);
    this.usersByEmail.set(user.email.toLowerCase(), user);
    return user;
  }
  findUserByEmail(email: string) {
    return this.usersByEmail.get(email.toLowerCase());
  }
  getUser(id: string) {
    return this.users.get(id);
  }
  updateUser(id: string, changes: Partial<User>) {
    const user = this.users.get(id);
    if (!user) return undefined;
    Object.assign(user, changes);
    return user;
  }
  getCart(userId: string): Cart {
    let cart = [...this.carts.values()].find((candidate) => candidate.userId === userId);
    if (!cart) {
      cart = { id: randomUUID(), userId, items: [], version: 0, updatedAt: new Date().toISOString() };
      this.carts.set(cart.id, cart);
    }
    return cart;
  }
  saveCart(cart: Cart) {
    cart.version += 1;
    cart.updatedAt = new Date().toISOString();
    this.carts.set(cart.id, cart);
    for (const confirmation of this.confirmations.values())
      if (confirmation.userId === cart.userId && confirmation.cartId === cart.id && !confirmation.consumedAt) confirmation.expiresAt = 0;
  }
  createConfirmation(value: Omit<Confirmation, "id">) {
    const id = randomBytes(32).toString("base64url");
    const confirmation = { ...value, id };
    this.confirmations.set(id, confirmation);
    return confirmation;
  }
  createApproval(value: Omit<Approval, "nonce">) {
    const nonce = randomBytes(32).toString("base64url");
    const approval = { ...value, nonce };
    this.approvals.set(nonce, approval);
    return approval;
  }
  snapshotHash(cart: Cart) {
    return createHash("sha256")
      .update(JSON.stringify({ version: cart.version, restaurantId: cart.restaurantId, items: cart.items }))
      .digest("hex");
  }
  getOrderForUser(userId: string, orderId: string) {
    const order = this.orders.get(orderId);
    return order?.userId === userId ? order : undefined;
  }
  createOrder(order: Order) {
    this.orders.set(order.id, order);
  }
  transition(order: Order, next: OrderStatus) {
    const allowed: Record<OrderStatus, OrderStatus[]> = {
      PLACED: ["ACCEPTED"],
      ACCEPTED: ["PREPARING"],
      PREPARING: ["OUT_FOR_DELIVERY"],
      OUT_FOR_DELIVERY: ["DELIVERED"],
      DELIVERED: [],
    };
    if (order.cancelledAt || !allowed[order.status].includes(next)) return false;
    order.status = next;
    order.updatedAt = new Date().toISOString();
    return true;
  }
}
